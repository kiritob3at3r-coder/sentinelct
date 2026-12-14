#!/usr/bin/env python3
"""
Post a tweet to @sentinel_ct via Twitter's internal GraphQL CreateTweet
mutation, using cookie-based auth (auth_token + ct0) and Chrome TLS+HTTP/2
impersonation via curl_cffi.

Why curl_cffi instead of httpx: x.com uses JA3 / HTTP/2 settings-frame
fingerprinting on write endpoints (CreateTweet, etc.). Plain Python httpx —
even with the right cookies and the right x-client-transaction-id header —
gets rejected with GraphQL error code 226 ("This request looks like it might
be automated"). curl_cffi wraps libcurl with the exact TLS extensions, cipher
order, ALPN list, and HTTP/2 SETTINGS frame that real Chrome 131 sends, so
the request is indistinguishable from a real browser at the network layer.

Why we still need x_client_transaction: in addition to the network-layer
fingerprint, x.com requires an `x-client-transaction-id` header on CreateTweet
that is computed from the home page's `twitter-site-verification` meta tag,
the four `loading-x-anim-N` SVG frames, and an `ondemand.s.<hash>a.js` KEY_BYTE
table. The standalone `x_client_transaction` package handles that math.

Usage:
    python3 post_tweet.py "tweet text here"
    python3 post_tweet.py --reply-to 1234567890 "reply text here"

Required env vars (loaded by run-loop.sh from /home/arisedev/promoSentinel/.env):
    TWITTER_AUTH_TOKEN   the auth_token cookie
    TWITTER_CT0          the ct0 cookie (also used as x-csrf-token)
    TWITTER_HANDLE       (optional) the handle, default "sentinel_ct" — only
                         used to format the success URL
    PROXY_URL            (optional) http(s) proxy URL with auth — should be
                         the same residential IP @sentinel_ct normally browses
                         from, to avoid x.com "logged in from new location"
                         anomaly detection on the cookie

On success: prints the tweet URL on stdout, exits 0.
On failure: prints "ERROR: ..." on stderr, exits non-zero.

Exit codes:
    0  posted successfully
    1  HTTP / GraphQL error
    2  bad input (missing or too-long text)
    3  missing required env vars
    4  curl_cffi or x_client_transaction not installed (run from the venv)
    5  could not discover CreateTweet queryId from x.com bundle
    6  could not compute x-client-transaction-id (x.com bundle layout changed)
"""
import json
import os
import re
import sys
import time
from pathlib import Path

try:
    from curl_cffi import requests as cc
except ImportError:
    print(
        "ERROR: curl_cffi is not installed. Activate the venv at "
        "/home/arisedev/promoSentinel/automation/venv first "
        "(pip install curl_cffi).",
        file=sys.stderr,
    )
    sys.exit(4)

try:
    import bs4
    from x_client_transaction import ClientTransaction
    from x_client_transaction.utils import get_ondemand_file_url
except ImportError as _e:
    print(
        "ERROR: x_client_transaction is not installed. "
        "Activate /home/arisedev/promoSentinel/automation/venv first "
        f"(pip install x_client_transaction_id beautifulsoup4). ({_e})",
        file=sys.stderr,
    )
    sys.exit(4)


# =============================================================================
# Constants
# =============================================================================

BEARER_TOKEN = (
    "AAAAAAAAAAAAAAAAAAAAANRILgAAAAAAnNwIzUejRCOuH5E6I8xnZz4puTs%3D"
    "1Zv7ttfk8LF81IUq16cHjhLTvJu4FA33AGWWjCpTnA"
)

# curl_cffi impersonation profile. chrome131 = Chrome 131 on Windows.
# Updated periodically as curl_cffi adds new profiles. If you bump this,
# also bump the User-Agent below to keep them in sync.
IMPERSONATE = "chrome131"

USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/131.0.0.0 Safari/537.36"
)

CACHE_PATH = Path("/tmp/sentinelct-promo-create-tweet-queryid.json")
CACHE_TTL_SEC = 6 * 3600


# =============================================================================
# QueryId discovery — Twitter rotates the CreateTweet queryId every few months.
# We discover it on first run by fetching x.com, walking the main JS bundles,
# and regexing out the `queryId / operationName: "CreateTweet"` pair, then
# cache the result to disk for 6h so we don't hammer x.com on every tweet.
# Mirrors scraper/twitter/query_id_updater.py.
# =============================================================================


def load_cached_queryid() -> str | None:
    try:
        if not CACHE_PATH.exists():
            return None
        data = json.loads(CACHE_PATH.read_text())
        if time.time() - float(data.get("ts", 0)) > CACHE_TTL_SEC:
            return None
        qid = data.get("queryId")
        if isinstance(qid, str) and len(qid) >= 8:
            return qid
    except Exception:
        return None
    return None


def save_cached_queryid(query_id: str) -> None:
    try:
        CACHE_PATH.write_text(
            json.dumps({"queryId": query_id, "ts": time.time()})
        )
    except Exception:
        pass


def discover_create_tweet_queryid(session: "cc.Session") -> str | None:
    """Fetch x.com, find main JS bundles, regex out CreateTweet's queryId."""
    try:
        resp = session.get("https://x.com")
    except Exception as e:
        print(
            f"ERROR: queryId discovery — failed to fetch x.com: "
            f"{type(e).__name__}: {e}",
            file=sys.stderr,
        )
        return None

    js_urls = re.findall(
        r'src="(https://abs\.twimg\.com/responsive-web/client-web[^"]*\.js)"',
        resp.text,
    )
    if not js_urls:
        js_urls = re.findall(
            r'"(https://abs\.twimg\.com/responsive-web/[^"]*main\.[^"]*\.js)"',
            resp.text,
        )

    if not js_urls:
        return None

    for js_url in js_urls[:15]:
        try:
            js_resp = session.get(js_url)
        except Exception:
            continue
        if js_resp.status_code != 200:
            continue

        body = js_resp.text
        m = re.search(
            r'queryId:\s*"([^"]+)"\s*,\s*operationName:\s*"CreateTweet"',
            body,
        )
        if m:
            return m.group(1)
        m = re.search(
            r'operationName:\s*"CreateTweet"\s*,\s*queryId:\s*"([^"]+)"',
            body,
        )
        if m:
            return m.group(1)

    return None


# =============================================================================
# Browser warmup — fetch x.com/home with cookies so x.com sets the additional
# session cookies (guest_id, twid, lang, __cf_bm) that a real browser would
# accumulate before posting. The home page response is also what we feed into
# x_client_transaction to derive the per-request transaction id.
# =============================================================================


def warmup_and_build_transaction(session: "cc.Session") -> ClientTransaction:
    """GET x.com/home, then fetch the ondemand.s.<hash>a.js chunk, then build
    a ClientTransaction. Raises Exception on any failure.
    """
    nav_headers = {
        "Accept": (
            "text/html,application/xhtml+xml,application/xml;q=0.9,"
            "image/avif,image/webp,*/*;q=0.8"
        ),
        "Accept-Language": "en-US,en;q=0.9",
        "sec-fetch-dest": "document",
        "sec-fetch-mode": "navigate",
        "sec-fetch-site": "none",
        "sec-fetch-user": "?1",
        "upgrade-insecure-requests": "1",
    }
    r = session.get("https://x.com/home", headers=nav_headers)
    if r.status_code != 200:
        raise RuntimeError(f"x.com/home returned HTTP {r.status_code}")

    home = bs4.BeautifulSoup(r.text, "html.parser")

    if not home.select_one("meta[name='twitter-site-verification']"):
        raise RuntimeError(
            "twitter-site-verification meta tag missing from home page — "
            "either x.com bundle layout changed or the cookies are stale"
        )
    if len(home.select("[id^='loading-x-anim']")) < 4:
        raise RuntimeError(
            "loading-x-anim SVG frames missing from home page — "
            "x.com bundle layout changed"
        )

    od_url = get_ondemand_file_url(home)
    od_resp = session.get(od_url)
    if od_resp.status_code != 200:
        raise RuntimeError(
            f"ondemand chunk fetch returned HTTP {od_resp.status_code}"
        )

    return ClientTransaction(home, od_resp.text)


# =============================================================================
# CreateTweet payload — features + variables that x.com currently sends.
# Sourced from twikit's `FEATURES` constant and confirmed against a live
# x.com/compose/post devtools snapshot. These will eventually rotate.
# If posting starts failing with 400 / "feature not enabled", snapshot the
# live request from a browser devtools session and update this dict.
# =============================================================================

CREATE_TWEET_FEATURES = {
    "creator_subscriptions_tweet_preview_api_enabled": True,
    "c9s_tweet_anatomy_moderator_badge_enabled": True,
    "tweetypie_unmention_optimization_enabled": True,
    "responsive_web_edit_tweet_api_enabled": True,
    "graphql_is_translatable_rweb_tweet_is_translatable_enabled": True,
    "view_counts_everywhere_api_enabled": True,
    "longform_notetweets_consumption_enabled": True,
    "responsive_web_twitter_article_tweet_consumption_enabled": True,
    "tweet_awards_web_tipping_enabled": False,
    "longform_notetweets_rich_text_read_enabled": True,
    "longform_notetweets_inline_media_enabled": True,
    "rweb_video_timestamps_enabled": True,
    "responsive_web_graphql_exclude_directive_enabled": True,
    "verified_phone_label_enabled": False,
    "freedom_of_speech_not_reach_fetch_enabled": True,
    "standardized_nudges_misinfo": True,
    "tweet_with_visibility_results_prefer_gql_limited_actions_policy_enabled": True,
    "responsive_web_media_download_video_enabled": False,
    "responsive_web_graphql_skip_user_profile_image_extensions_enabled": False,
    "responsive_web_graphql_timeline_navigation_enabled": True,
    "responsive_web_enhance_cards_enabled": False,
}


def build_create_tweet_variables(text: str, reply_to: str | None = None) -> dict:
    variables = {
        "tweet_text": text,
        "dark_request": False,
        "media": {
            "media_entities": [],
            "possibly_sensitive": False,
        },
        "semantic_annotation_ids": [],
    }
    if reply_to:
        variables["reply"] = {
            "in_reply_to_tweet_id": str(reply_to),
            "exclude_reply_user_ids": [],
        }
    return variables


# =============================================================================
# Main
# =============================================================================


def main() -> int:
    # Parse args: optional --reply-to <id> followed by tweet text
    args = sys.argv[1:]
    reply_to: str | None = None
    if args and args[0] == "--reply-to":
        if len(args) < 3:
            print(
                "ERROR: --reply-to requires a tweet id and text "
                "(usage: post_tweet.py --reply-to 1234 'text')",
                file=sys.stderr,
            )
            return 2
        reply_to = args[1].strip()
        if not reply_to.isdigit():
            print(
                f"ERROR: --reply-to expects numeric tweet id, got {reply_to!r}",
                file=sys.stderr,
            )
            return 2
        args = args[2:]

    if not args or not args[0].strip():
        print(
            "ERROR: missing tweet text "
            "(usage: post_tweet.py 'text'  OR  post_tweet.py --reply-to <id> 'text')",
            file=sys.stderr,
        )
        return 2

    # Reject unknown flags up front. The body is positional — passing e.g.
    # `--text 'foo'` would otherwise post the literal string "--text".
    if args[0].startswith("--"):
        print(
            f"ERROR: unknown flag {args[0]!r} — tweet text is positional. "
            "Usage: post_tweet.py 'text'  OR  post_tweet.py --reply-to <id> 'text'",
            file=sys.stderr,
        )
        return 2

    text = args[0]
    if len(text) > 280:
        print(
            f"ERROR: tweet too long ({len(text)} chars, max 280)",
            file=sys.stderr,
        )
        return 2

    auth_token = os.environ.get("TWITTER_AUTH_TOKEN")
    ct0 = os.environ.get("TWITTER_CT0")
    handle = os.environ.get("TWITTER_HANDLE", "sentinel_ct")
    proxy = os.environ.get("PROXY_URL") or os.environ.get("PROXY") or None

    missing = [
        name
        for name, val in (
            ("TWITTER_AUTH_TOKEN", auth_token),
            ("TWITTER_CT0", ct0),
        )
        if not val
    ]
    if missing:
        print(
            f"ERROR: missing required env vars: {', '.join(missing)}",
            file=sys.stderr,
        )
        return 3

    # curl_cffi Session — impersonates real Chrome 131 at the TLS + HTTP/2
    # layer, which is what x.com fingerprints on CreateTweet. Cookies are
    # seeded from env, then the warmup GET adds whatever else x.com expects
    # (guest_id, twid, __cf_bm, lang).
    session = cc.Session(
        impersonate=IMPERSONATE,
        proxy=proxy,
        cookies={"ct0": ct0, "auth_token": auth_token},
        timeout=30,
    )

    try:
        # 1. Discover queryId (cached on disk for 6h)
        query_id = load_cached_queryid()
        if not query_id:
            query_id = discover_create_tweet_queryid(session)
            if not query_id:
                print(
                    "ERROR: could not discover CreateTweet queryId from x.com bundle",
                    file=sys.stderr,
                )
                return 5
            save_cached_queryid(query_id)

        # 2. Browser warmup + build ClientTransaction
        try:
            ct = warmup_and_build_transaction(session)
        except Exception as e:
            print(
                "ERROR: could not compute x-client-transaction-id "
                f"({type(e).__name__}: {e}). x.com may have rotated the "
                "loading-x-anim frames or the ondemand.s chunk format.",
                file=sys.stderr,
            )
            return 6

        # 3. Generate the per-request transaction id
        path = f"/i/api/graphql/{query_id}/CreateTweet"
        try:
            transaction_id = ct.generate_transaction_id("POST", path)
        except Exception as e:
            print(
                f"ERROR: ClientTransaction.generate_transaction_id failed: "
                f"{type(e).__name__}: {e}",
                file=sys.stderr,
            )
            return 6

        # 4. POST CreateTweet. Use the freshest ct0 from the cookie jar in case
        # x.com rotated it during the warmup.
        fresh_ct0 = session.cookies.get("ct0", ct0)
        url = f"https://x.com{path}"
        body = {
            "variables": build_create_tweet_variables(text, reply_to=reply_to),
            "features": CREATE_TWEET_FEATURES,
            "queryId": query_id,
        }
        headers = {
            "authorization": f"Bearer {BEARER_TOKEN}",
            "content-type": "application/json",
            "x-twitter-auth-type": "OAuth2Session",
            "x-twitter-active-user": "yes",
            "x-twitter-client-language": "en",
            "referer": "https://x.com/home",
            "origin": "https://x.com",
            "x-csrf-token": fresh_ct0,
            "x-client-transaction-id": transaction_id,
        }

        try:
            resp = session.post(url, json=body, headers=headers)
        except Exception as e:
            print(
                f"ERROR: HTTP request failed: {type(e).__name__}: {e}",
                file=sys.stderr,
            )
            return 1
    finally:
        try:
            session.close()
        except Exception:
            pass

    # If the queryId looks stale (400/404), blow away the cache so the next
    # invocation re-discovers it.
    if resp.status_code in (400, 404):
        try:
            CACHE_PATH.unlink(missing_ok=True)
        except Exception:
            pass

    if resp.status_code != 200:
        print(
            f"ERROR: HTTP {resp.status_code}: {resp.text[:400]}",
            file=sys.stderr,
        )
        return 1

    try:
        data = resp.json()
    except Exception as e:
        print(
            f"ERROR: invalid JSON response: {e}: {resp.text[:200]}",
            file=sys.stderr,
        )
        return 1

    if "errors" in data and not data.get("data", {}).get("create_tweet"):
        msg = data["errors"][0].get("message", "unknown GraphQL error")
        print(f"ERROR: GraphQL error: {msg}", file=sys.stderr)
        return 1

    # Walk the response shape: data.create_tweet.tweet_results.result.rest_id
    try:
        result = data["data"]["create_tweet"]["tweet_results"]["result"]
        tweet_id = result.get("rest_id")
        if not tweet_id and isinstance(result.get("legacy"), dict):
            tweet_id = result["legacy"].get("id_str")
        if not tweet_id:
            raise KeyError("rest_id / legacy.id_str both missing")
    except (KeyError, TypeError) as e:
        print(
            f"ERROR: unexpected response shape: {e}: {json.dumps(data)[:300]}",
            file=sys.stderr,
        )
        return 1

    print(f"https://x.com/{handle}/status/{tweet_id}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
