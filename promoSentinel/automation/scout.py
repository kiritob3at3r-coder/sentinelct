#!/usr/bin/env python3
"""
scout.py — hunt for reply candidates via the SentinelCT API.

Purpose:
    The promo loop (task.md §2 step 9) wants to engage in crypto-native lanes
    — sniper bot devs, alpha-group operators, "missed by 3 seconds" venting,
    JPEG-CA tactics, DexScreener/KOL discussions — WITHOUT going anywhere near
    X-API / Twitter-API / OAuth / dev-account compliance bait (see
    messaging/do-not-say.md and tweets/reply-templates.md § "DO NOT reply to").

    This script dogfoods our own API (via INTERNAL_API_KEY) to search for
    candidate tweets matching the "DO reply to" lanes, filters out anything
    that matches the compliance blacklist, dedupes against engage-log.jsonl,
    matches each candidate to a reply-templates.md scenario, and prints a
    ranked JSON list of candidates on stdout.

    The calling loop (Claude, invoked by run-loop.sh) then picks the top
    candidate, drafts a reply using the matched scenario as a template,
    runs the reply through task.md §2 step 7 guardrails, and posts it via
    `post_tweet.py --reply-to <id> "..."`.

Usage:
    python3 scout.py                      # default run, JSON array on stdout
    python3 scout.py --limit 5            # return at most 5 candidates
    python3 scout.py --max-age-hours 4    # override freshness window
    python3 scout.py --verbose            # also print filter rejections to stderr

Env vars (from /home/arisedev/promoSentinel/.env):
    INTERNAL_API_KEY   SentinelCT API key (sk_internal_* or sk_live_*)

Exit codes:
    0  printed candidates (may be empty array if nothing matched)
    1  API error / network / auth failure
    2  missing INTERNAL_API_KEY
"""
import argparse
import json
import os
import re
import sys
import urllib.parse
from datetime import datetime, timezone
from pathlib import Path

try:
    import httpx
except ImportError:
    # Fall back to urllib so scout.py can run even without the venv. The
    # promo bot venv has curl_cffi but not httpx — urllib is always available.
    httpx = None
    import urllib.request
    import urllib.error


API_BASE = "https://sentinel-ct.fun"
ENGAGE_LOG = Path(__file__).resolve().parent / "engage-log.jsonl"


# =============================================================================
# Search queries — one per "DO reply to" lane from reply-templates.md.
# Each row: (lane_id, query_string, weight_bonus)
# Query syntax follows X search operators (see api/endpoints.md cheat sheet).
# We keep min_faves low enough to catch real people venting but high enough
# to avoid bot spam. -is:retweet is critical; -filter:replies keeps us on
# top-level tweets (replying to a reply looks spammy and rarely converts).
# =============================================================================

SCOUT_QUERIES = [
    # Sniper bot devs building and shipping — direct API customer lane
    ("sniper_bot_dev", '"sniper bot" lang:en min_faves:5 -is:retweet -filter:replies', 1.2),
    ("sniper_bot_dev", '"sniper" "bot" building lang:en min_faves:5 -is:retweet -filter:replies', 1.0),

    # Alpha group operators — white-label TG bot lane
    ("alpha_group_operator", '"alpha group" lang:en min_faves:5 -is:retweet -filter:replies', 1.3),
    ("alpha_group_operator", '"alpha chat" telegram lang:en min_faves:5 -is:retweet -filter:replies', 1.2),
    ("alpha_group_operator", '"tg group" alpha crypto lang:en min_faves:5 -is:retweet -filter:replies', 1.1),

    # Missed-runner venting — direct TG bot pain signal
    ("missed_runner", '"missed" "runner" lang:en min_faves:5 -is:retweet -filter:replies', 1.3),
    ("missed_by_seconds", '"missed by" seconds crypto lang:en min_faves:3 -is:retweet -filter:replies', 1.4),
    ("missed_by_seconds", '"3 seconds" crypto lang:en min_faves:3 -is:retweet -filter:replies', 1.2),

    # AFK missing alpha — emotional pain signal
    ("afk_missed_alpha", '"afk" "missed" crypto lang:en min_faves:3 -is:retweet -filter:replies', 1.1),

    # JPEG CA tactic — direct OCR feature opportunity
    ("jpeg_ca", '"screenshot" "ca" crypto lang:en min_faves:5 -is:retweet -filter:replies', 1.2),
    ("jpeg_ca", '"jpeg" contract crypto lang:en min_faves:3 -is:retweet -filter:replies', 1.1),

    # DexScreener / enrichment discussions — natural enrichment angle
    ("dexscreener_enrichment", 'dexscreener data api lang:en min_faves:5 -is:retweet -filter:replies', 1.0),
    ("dexscreener_enrichment", '"dex screener" crypto lang:en min_faves:5 -is:retweet -filter:replies', 0.9),

    # Project founders wanting mention monitoring
    ("project_mention_monitor", '"monitor" "mentions" crypto lang:en min_faves:3 -is:retweet -filter:replies', 1.0),
    ("project_mention_monitor", '"track mentions" crypto lang:en min_faves:3 -is:retweet -filter:replies', 1.0),

    # TG-bot-for-CT-alerts question
    ("tg_bot_question", '"telegram bot" "twitter" crypto lang:en min_faves:3 -is:retweet -filter:replies', 1.0),
    ("tg_bot_question", '"telegram bot" alerts crypto lang:en min_faves:3 -is:retweet -filter:replies', 1.0),

    # Nostalgia for "old days of crypto twitter"
    ("nostalgia_ct", '"old days" "ct" lang:en min_faves:5 -is:retweet -filter:replies', 0.9),
    ("nostalgia_ct", '"crypto twitter" "used to" lang:en min_faves:5 -is:retweet -filter:replies', 0.9),

    # Fresh pump.fun / solana meme traffic (broad net, low weight)
    ("pumpfun_activity", 'pump.fun solana lang:en min_faves:20 -is:retweet -filter:replies', 0.7),
]


# =============================================================================
# Compliance blacklist — tweets matching ANY of these patterns are REJECTED.
# Sourced from messaging/do-not-say.md § "Replying to X-API / Twitter-API
# conversations" and tweets/reply-templates.md § "DO NOT reply to".
# =============================================================================

COMPLIANCE_BLACKLIST = re.compile(
    r"\b("
    r"x[- ]?api"
    r"|twitter[- ]?api"
    r"|dev(eloper)?[- ]?account"
    r"|api[- ]?pricing"
    r"|api[- ]?limit"
    r"|api[- ]?cost"
    r"|rate[- ]?limit"
    r"|oauth"
    r"|xmcp"
    r"|xurl"
    r"|api[- ]?suspend"
    r"|api[- ]?reject"
    r"|api[- ]?outage"
    r"|rest[- ]?api\b"
    r"|graphql"
    r"|scraping"
    r"|scraper"
    r"|burner[- ]?account"
    r")\b",
    re.IGNORECASE,
)

# Soft reject: don't reply to tweets that look like promo / 100x / financial-advice bait
SPAM_BLACKLIST = re.compile(
    r"\b("
    r"100x"
    r"|10x[- ]?guaranteed"
    r"|\$100k[- ]?challenge"
    r"|guaranteed[- ]?profit"
    r"|to[- ]?the[- ]?moon"
    r"|dm[- ]?me[- ]?for"
    r"|dm[- ]?for[- ]?signals"
    r"|join[- ]?my[- ]?vip"
    r"|rip[- ]"
    r"|memorial"
    r")\b",
    re.IGNORECASE,
)

# Reject non-crypto false positives that the regex-based lane queries pick up:
# baseball / football / basketball / cricket (where "runner", "missed", "sniper"
# all show up naturally); stock-market options signals (KC SNIPER BOT for $SPY);
# and NFT project promos (NFT sniper bots, Discord mint activity).
OFF_TOPIC_BLACKLIST = re.compile(
    r"\b("
    # Baseball / softball
    r"reds|yankees|mets|dodgers|cubs|phillies|astros|braves|rangers|giants"
    r"|pitch[- ]?clock|inning|batter|dugout|bullpen|homer|strikeout|softball|mlb"
    # Football / soccer
    r"|nfl|quarterback|touchdown|fumble|linebacker|punt|field[- ]?goal|halftime"
    r"|premier[- ]?league|champions[- ]?league|la[- ]?liga"
    # Basketball
    r"|nba|rebound|lay[- ]?up|three[- ]?pointer|dunk|coach[- ]?k"
    # Hockey
    r"|nhl|hat[- ]?trick|power[- ]?play|goaltender"
    # Generic promo markers
    r"|premium[- ]?discord[- ]?access"
    # NFT project promos (brand-by-association risk)
    r"|nft[- ]?sniper|nft[- ]?mint|genesis[- ]?nft|discord[- ]?mint"
    r"|jpeg[- ]?mint|eth[- ]?mint"
    r")\b",
    re.IGNORECASE,
)

# Stock-market options signals — not crypto, not our lane. `\b` can't sit
# before `$`, so this is a separate regex with its own boundary rules.
STOCK_TICKER_BLACKLIST = re.compile(
    r"(?i)(?:(?<=\s)|^)\$("
    r"spy|qqq|tsla|aapl|msft|amzn|googl?|nvda|meta|nflx|dia|iwm|"
    r"amd|pltr|amc|gme|rivn|nio|snap|ba|dis|ibm|v|ma|jpm|bac|wfc|"
    r"sofi|coin|mstr|t|xom|cvx|ual|aal|dal"
    r")(?=\s|$|[.,!?])"
)


# =============================================================================
# Scenario matchers — map a candidate tweet to one of the 14 reply-templates
# scenarios. Used downstream by the calling loop to pick the right template.
# Order matters — first match wins.
# =============================================================================

SCENARIO_MATCHERS = [
    # (scenario_id, regex, human_label)
    ("missed_3_seconds", re.compile(r"\bmissed\b.*\b(\d+\s*seconds?|seconds?)\b", re.I),
        "Someone missed a CA 'by seconds'"),
    ("missed_runner", re.compile(r"\bmissed\b.*\b(runner|pump|launch)\b", re.I),
        "Someone says they missed a runner"),
    ("alpha_group_operator", re.compile(r"\b(alpha\s+(group|chat|bot)|tg\s+(group|chat))\b", re.I),
        "Alpha-group operator — white-label opportunity"),
    ("sniper_bot_dev", re.compile(r"\b(sniper\s+bot|sniper|snipe)\b.*\b(build|built|ship|shipping|dev|devving)\b", re.I),
        "Sniper-bot dev building"),
    ("sniper_bot_dev", re.compile(r"\b(build|built|building)\b.*\b(sniper|bot)\b", re.I),
        "Sniper-bot dev building"),
    ("tg_bot_question", re.compile(r"\b(telegram\s*bot|tg\s*bot)\b.*\b(twitter|ct|alpha|alert)", re.I),
        "Someone asking about TG bot for CT alerts"),
    ("jpeg_ca", re.compile(r"\b(jpeg|screenshot|image)\b.*\b(ca|contract)\b", re.I),
        "JPEG CA tactic"),
    ("afk_missed", re.compile(r"\bafk\b.*\bmissed\b", re.I),
        "AFK missed alpha"),
    ("nostalgia_ct", re.compile(r"\b(old\s+days|back\s+when)\b.*\b(ct|crypto\s+twitter)\b", re.I),
        "Nostalgia for old CT days"),
    ("dexscreener", re.compile(r"\bdex\s*screener\b.*\b(data|api|attach|enrich)\b", re.I),
        "DexScreener / enrichment discussion"),
    ("project_mention_monitor", re.compile(r"\b(monitor|track)\b.*\bmention", re.I),
        "Project founder wanting mention monitoring"),
    # Fallback scenario — generic 3-second-gap TG bot pitch, only used if
    # nothing else matched and the candidate is still interesting.
    ("generic_tg_bot", re.compile(r"\b(pump\.?fun|runner|\$[A-Z]{2,6})\b", re.I),
        "Generic pump.fun / runner activity"),
]


# =============================================================================
# HTTP layer — prefer httpx if available, fall back to urllib.
# Uses INTERNAL_API_KEY; times out at 20s per request.
# =============================================================================


def http_get_json(path: str, params: dict, api_key: str) -> dict:
    url = API_BASE + path
    if httpx is not None:
        try:
            r = httpx.get(
                url,
                params=params,
                headers={"x-api-key": api_key},
                timeout=20,
            )
            r.raise_for_status()
            return r.json()
        except httpx.HTTPError as e:
            raise RuntimeError(f"httpx error on {path}: {e}") from e
    else:
        full = url + "?" + urllib.parse.urlencode(params)
        req = urllib.request.Request(full, headers={"x-api-key": api_key})
        try:
            with urllib.request.urlopen(req, timeout=20) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            body = e.read().decode("utf-8", errors="replace")[:200]
            raise RuntimeError(f"HTTP {e.code} on {path}: {body}") from e
        except urllib.error.URLError as e:
            raise RuntimeError(f"network error on {path}: {e}") from e


# =============================================================================
# Engage-log dedup — we don't reply to the same source tweet twice.
# =============================================================================


def load_replied_tweet_ids() -> set[str]:
    """Load tweet IDs we've already engaged with (replied to or skipped) from
    engage-log.jsonl. Reads multiple key names for forward/backward compat
    with task.md §2 step 9 schema: prefer `in_reply_to_tweet_id`, fall back
    to `source_tweet_id` and `tweet_id`."""
    if not ENGAGE_LOG.exists():
        return set()
    ids: set[str] = set()
    try:
        with ENGAGE_LOG.open() as f:
            for line in f:
                line = line.strip()
                if not line:
                    continue
                try:
                    obj = json.loads(line)
                except json.JSONDecodeError:
                    continue
                tid = (
                    obj.get("in_reply_to_tweet_id")
                    or obj.get("source_tweet_id")
                    or obj.get("tweet_id")
                )
                if tid:
                    ids.add(str(tid))
    except OSError:
        pass
    return ids


# =============================================================================
# Candidate filtering + scoring
# =============================================================================


def parse_iso_utc(ts: str) -> datetime | None:
    if not ts:
        return None
    try:
        # API returns "2026-04-09T02:51:00+00:00"
        return datetime.fromisoformat(ts)
    except ValueError:
        return None


def score_candidate(
    tweet: dict,
    lane_id: str,
    lane_weight: float,
    now: datetime,
) -> float:
    """Higher = better."""
    eng = tweet.get("engagement") or {}
    likes = int(eng.get("likes") or 0)
    replies = int(eng.get("replies") or 0)
    views = int(eng.get("views") or 0)
    quotes = int(eng.get("quotes") or 0)

    # Engagement score (log-ish so a 1000-like tweet doesn't dominate everything)
    eng_score = (likes ** 0.6) + (replies * 0.8) + (quotes * 1.2) + (views ** 0.35)

    # Freshness bonus — ideal window is 30 minutes to 2 hours old. Too fresh
    # and there are no organic replies to land alongside; too old and the
    # thread is dead.
    created = parse_iso_utc(tweet.get("tweetCreatedAt", ""))
    fresh_bonus = 1.0
    if created:
        age_min = (now - created).total_seconds() / 60
        if age_min < 10:
            fresh_bonus = 0.5   # too fresh, no engagement yet
        elif age_min < 30:
            fresh_bonus = 0.9
        elif 30 <= age_min <= 180:
            fresh_bonus = 1.2   # sweet spot
        elif 180 < age_min <= 360:
            fresh_bonus = 1.0
        else:
            fresh_bonus = 0.6   # getting stale

    # Reply-density penalty — avoid tweets with 500+ existing replies where
    # ours will get buried.
    if replies > 500:
        eng_score *= 0.4
    elif replies > 200:
        eng_score *= 0.7

    return eng_score * lane_weight * fresh_bonus


def candidate_age_minutes(tweet: dict, now: datetime) -> int | None:
    created = parse_iso_utc(tweet.get("tweetCreatedAt", ""))
    if not created:
        return None
    return int((now - created).total_seconds() / 60)


def match_scenario(content: str) -> tuple[str, str] | None:
    for scenario_id, pattern, label in SCENARIO_MATCHERS:
        if pattern.search(content):
            return scenario_id, label
    return None


def is_compliance_bait(content: str) -> bool:
    return bool(COMPLIANCE_BLACKLIST.search(content))


def is_spam_bait(content: str) -> bool:
    return bool(SPAM_BLACKLIST.search(content))


def is_off_topic(content: str) -> bool:
    return bool(OFF_TOPIC_BLACKLIST.search(content)) or bool(STOCK_TICKER_BLACKLIST.search(content))


def filter_candidate(
    tweet: dict,
    lane_id: str,
    now: datetime,
    replied_ids: set[str],
    min_age_min: int,
    max_age_hours: int,
    verbose: bool,
) -> tuple[bool, str]:
    """Return (keep, reject_reason)."""
    tid = str(tweet.get("tweetId") or "")
    if not tid:
        return False, "missing_id"
    if tid in replied_ids:
        return False, "already_replied"

    author = (tweet.get("authorUsername") or "").lower()
    # Don't reply to our own tweets.
    if author in {"sentinel_ct", "sentinelct_bot"}:
        return False, "self_tweet"

    content = tweet.get("content") or ""
    if not content:
        return False, "empty_content"

    # Skip replies — we want top-level tweets only.
    if tweet.get("inReplyToTweetId"):
        return False, "is_reply"

    if is_compliance_bait(content):
        return False, "compliance_bait"
    if is_spam_bait(content):
        return False, "spam_bait"
    if is_off_topic(content):
        return False, "off_topic"

    # Language filter — we only reply in English for now.
    lang = tweet.get("lang")
    if lang and lang != "en":
        return False, f"lang_{lang}"

    # Freshness window
    age_min = candidate_age_minutes(tweet, now)
    if age_min is None:
        return False, "no_age"
    if age_min < min_age_min:
        return False, f"too_fresh_{age_min}m"
    if age_min > max_age_hours * 60:
        return False, f"too_stale_{age_min}m"

    # Engagement floor — skip tweets with zero engagement (likely spam or
    # brand-new tweets from accounts with no reach).
    eng = tweet.get("engagement") or {}
    likes = int(eng.get("likes") or 0)
    views = int(eng.get("views") or 0)
    if likes < 2 and views < 100:
        return False, f"low_engagement_{likes}l_{views}v"

    return True, "ok"


# =============================================================================
# Main
# =============================================================================


def main() -> int:
    parser = argparse.ArgumentParser(description="Hunt reply candidates")
    parser.add_argument("--limit", type=int, default=8,
                        help="max candidates to print (default 8)")
    parser.add_argument("--per-query-limit", type=int, default=15,
                        help="max results to pull per search query (default 15)")
    parser.add_argument("--min-age-minutes", type=int, default=15,
                        help="reject tweets younger than this (default 15)")
    parser.add_argument("--max-age-hours", type=int, default=6,
                        help="reject tweets older than this (default 6)")
    parser.add_argument("--verbose", action="store_true",
                        help="print filter rejections to stderr")
    args = parser.parse_args()

    api_key = os.environ.get("INTERNAL_API_KEY") or os.environ.get("SENTINELCT_API_KEY")
    if not api_key:
        print(
            "ERROR: INTERNAL_API_KEY not set in env "
            "(expected in /home/arisedev/promoSentinel/.env)",
            file=sys.stderr,
        )
        return 2

    now = datetime.now(timezone.utc)
    replied_ids = load_replied_tweet_ids()
    seen_tweet_ids: set[str] = set()
    candidates: list[dict] = []
    reject_counts: dict[str, int] = {}

    for lane_id, query, weight in SCOUT_QUERIES:
        try:
            resp = http_get_json(
                "/v1/search/tweets",
                {"query": query, "limit": args.per_query_limit},
                api_key,
            )
        except RuntimeError as e:
            print(f"WARN: query {lane_id!r} failed: {e}", file=sys.stderr)
            continue

        if resp.get("status") != "success":
            print(
                f"WARN: query {lane_id!r} returned non-success: "
                f"{json.dumps(resp)[:200]}",
                file=sys.stderr,
            )
            continue

        tweets = (resp.get("data") or {}).get("tweets") or []
        for tweet in tweets:
            tid = str(tweet.get("tweetId") or "")
            if not tid or tid in seen_tweet_ids:
                continue
            seen_tweet_ids.add(tid)

            keep, reason = filter_candidate(
                tweet, lane_id, now, replied_ids,
                args.min_age_minutes, args.max_age_hours, args.verbose,
            )
            reject_counts[reason] = reject_counts.get(reason, 0) + 1
            if not keep:
                if args.verbose:
                    print(
                        f"  skip {tid} ({reason}): "
                        f"{(tweet.get('content') or '')[:80]!r}",
                        file=sys.stderr,
                    )
                continue

            # Pick best scenario match (fall back to lane_id if nothing matches)
            scenario_match = match_scenario(tweet.get("content") or "")
            if scenario_match:
                scenario_id, scenario_label = scenario_match
            else:
                scenario_id, scenario_label = lane_id, f"lane:{lane_id}"

            score = score_candidate(tweet, lane_id, weight, now)

            author = tweet.get("authorUsername") or ""
            candidates.append({
                "tweetId": tid,
                "authorUsername": author,
                "content": tweet.get("content") or "",
                "url": f"https://x.com/{author}/status/{tid}" if author else "",
                "scenario": scenario_id,
                "scenarioLabel": scenario_label,
                "laneId": lane_id,
                "score": round(score, 2),
                "engagement": tweet.get("engagement") or {},
                "tweetCreatedAt": tweet.get("tweetCreatedAt"),
                "ageMinutes": candidate_age_minutes(tweet, now),
                "matchedQuery": query,
            })

    # Rank by score desc, take top N
    candidates.sort(key=lambda c: c["score"], reverse=True)
    top = candidates[: args.limit]

    if args.verbose:
        print(
            f"scout: examined {len(seen_tweet_ids)} unique tweets across "
            f"{len(SCOUT_QUERIES)} queries; kept {len(candidates)}, "
            f"returning top {len(top)}",
            file=sys.stderr,
        )
        print(f"scout: reject reasons: {reject_counts}", file=sys.stderr)

    print(json.dumps(top, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
