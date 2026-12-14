#!/usr/bin/env python3
"""
Delete one of @sentinel_ct's own tweets via X internal GraphQL DeleteTweet
mutation. Reuses post_tweet.py's curl_cffi + x_client_transaction infrastructure.

Usage:
    python3 delete_tweet.py <tweet_id>

Exit codes mirror post_tweet.py.
"""
import json
import os
import re
import sys
import time
from pathlib import Path

# Reuse the warmup / transaction / cookie infrastructure from post_tweet.py
import post_tweet as pt

CACHE_PATH = Path("/tmp/sentinelct-promo-delete-tweet-queryid.json")
CACHE_TTL_SEC = 6 * 3600


def load_cached_queryid():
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


def save_cached_queryid(query_id):
    try:
        CACHE_PATH.write_text(
            json.dumps({"queryId": query_id, "ts": time.time()})
        )
    except Exception:
        pass


def discover_delete_tweet_queryid(session):
    """Same JS-bundle scrape as CreateTweet but pulling DeleteTweet's queryId."""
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

    for js_url in js_urls[:15]:
        try:
            js_resp = session.get(js_url)
        except Exception:
            continue
        if js_resp.status_code != 200:
            continue
        body = js_resp.text
        m = re.search(
            r'queryId:\s*"([^"]+)"\s*,\s*operationName:\s*"DeleteTweet"',
            body,
        )
        if m:
            return m.group(1)
        m = re.search(
            r'operationName:\s*"DeleteTweet"\s*,\s*queryId:\s*"([^"]+)"',
            body,
        )
        if m:
            return m.group(1)
    return None


def main() -> int:
    args = sys.argv[1:]
    if not args:
        print("ERROR: missing tweet id (usage: delete_tweet.py <id>)", file=sys.stderr)
        return 2
    tweet_id = args[0].strip()
    if not tweet_id.isdigit():
        print(f"ERROR: tweet id must be numeric, got {tweet_id!r}", file=sys.stderr)
        return 2

    auth_token = os.environ.get("TWITTER_AUTH_TOKEN")
    ct0 = os.environ.get("TWITTER_CT0")
    proxy = os.environ.get("PROXY_URL") or os.environ.get("PROXY") or None
    if not auth_token or not ct0:
        print("ERROR: missing TWITTER_AUTH_TOKEN / TWITTER_CT0", file=sys.stderr)
        return 3

    session = pt.cc.Session(
        impersonate=pt.IMPERSONATE,
        proxy=proxy,
        cookies={"ct0": ct0, "auth_token": auth_token},
        timeout=30,
    )

    try:
        query_id = load_cached_queryid()
        if not query_id:
            query_id = discover_delete_tweet_queryid(session)
            if not query_id:
                print("ERROR: could not discover DeleteTweet queryId", file=sys.stderr)
                return 5
            save_cached_queryid(query_id)

        try:
            ct = pt.warmup_and_build_transaction(session)
        except Exception as e:
            print(
                f"ERROR: could not compute x-client-transaction-id "
                f"({type(e).__name__}: {e})",
                file=sys.stderr,
            )
            return 6

        path = f"/i/api/graphql/{query_id}/DeleteTweet"
        try:
            transaction_id = ct.generate_transaction_id("POST", path)
        except Exception as e:
            print(
                f"ERROR: ClientTransaction.generate_transaction_id failed: "
                f"{type(e).__name__}: {e}",
                file=sys.stderr,
            )
            return 6

        fresh_ct0 = session.cookies.get("ct0", ct0)
        url = f"https://x.com{path}"
        body = {
            "variables": {"tweet_id": tweet_id, "dark_request": False},
            "queryId": query_id,
        }
        headers = {
            "authorization": f"Bearer {pt.BEARER_TOKEN}",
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
            print(f"ERROR: HTTP request failed: {type(e).__name__}: {e}", file=sys.stderr)
            return 1
    finally:
        try:
            session.close()
        except Exception:
            pass

    if resp.status_code in (400, 404):
        try:
            CACHE_PATH.unlink(missing_ok=True)
        except Exception:
            pass

    if resp.status_code != 200:
        print(f"ERROR: HTTP {resp.status_code}: {resp.text[:400]}", file=sys.stderr)
        return 1

    try:
        data = resp.json()
    except Exception as e:
        print(f"ERROR: invalid JSON response: {e}: {resp.text[:200]}", file=sys.stderr)
        return 1

    if "errors" in data and not data.get("data"):
        msg = data["errors"][0].get("message", "unknown GraphQL error")
        print(f"ERROR: GraphQL error: {msg}", file=sys.stderr)
        return 1

    print(f"deleted: {tweet_id}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
