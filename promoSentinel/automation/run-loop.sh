#!/usr/bin/env bash
#
# SentinelCT promo loop wrapper.
#
# Invoked every 30 minutes by sentinelct-promo.timer (or by cron, or manually).
# Sources /home/arisedev/promoSentinel/.env (which already holds @sentinel_ct's
# auth_token + ct0 + the residential proxy URL), then runs Claude in headless
# mode with a prompt that tells it to read task.md and execute one iteration
# of the loop. Claude makes its own decision to post or skip; the post_tweet.py
# script is the only side-effect channel and uses the same cookie-based
# GraphQL auth pattern as the SentinelCT scraper.
#
# Manual test:
#     ./run-loop.sh
#
# All output is mirrored to automation/logs/run-<timestamp>.log AND to stdout
# so journalctl captures it under the systemd unit too.

set -uo pipefail

PROMO_DIR="/home/arisedev/promoSentinel"
AUTO_DIR="${PROMO_DIR}/automation"
LOG_DIR="${AUTO_DIR}/logs"
ENV_FILE="${PROMO_DIR}/.env"
POST_LOG="${AUTO_DIR}/post-log.jsonl"
VENV_PY="${AUTO_DIR}/venv/bin/python3"

mkdir -p "$LOG_DIR"
TS_UTC=$(date -u +%Y%m%dT%H%M%SZ)
LOG_FILE="${LOG_DIR}/run-${TS_UTC}.log"

# Mirror everything to the log file from here on out.
exec > >(tee -a "$LOG_FILE") 2>&1

echo "==================================================================="
echo "[$(date -u +%FT%TZ)] sentinelct-promo iteration starting"
echo "  promo dir : $PROMO_DIR"
echo "  log file  : $LOG_FILE"
echo "  post log  : $POST_LOG"
echo "  env file  : $ENV_FILE"
echo "==================================================================="

if [ ! -f "$ENV_FILE" ]; then
    echo "[$(date -u +%FT%TZ)] FATAL: $ENV_FILE missing"
    echo "    The promo bot uses /home/arisedev/promoSentinel/.env directly —"
    echo "    no separate credentials.env is needed. Make sure that file exists"
    echo "    and contains TWITTER_AUTH_TOKEN, TWITTER_CT0, and PROXY_URL."
    exit 1
fi

# Load the existing promoSentinel .env. The file uses plain KEY=value lines
# and is shell-safe (no spaces in values). `set -a` exports everything we
# source so the child process (claude → bash → post_tweet.py) inherits them.
# shellcheck disable=SC1090
set -a
source "$ENV_FILE"
set +a

if [ -z "${TWITTER_AUTH_TOKEN:-}" ] || [ -z "${TWITTER_CT0:-}" ]; then
    echo "[$(date -u +%FT%TZ)] FATAL: TWITTER_AUTH_TOKEN or TWITTER_CT0 missing after sourcing $ENV_FILE"
    exit 1
fi
if [ -z "${PROXY_URL:-}" ]; then
    echo "[$(date -u +%FT%TZ)] WARN: PROXY_URL not set — posting will go out from this server's bare IP."
    echo "    That's a different IP than @sentinel_ct usually browses from and may trigger"
    echo "    'logged in from new location' anomaly detection on the cookie. Consider"
    echo "    setting PROXY_URL in $ENV_FILE to the residential proxy IP."
fi
if [ ! -x "$VENV_PY" ]; then
    echo "[$(date -u +%FT%TZ)] FATAL: $VENV_PY not found or not executable."
    echo "    The poster depends on the x_client_transaction package which only"
    echo "    lives in the venv at ${AUTO_DIR}/venv/. Recreate it with:"
    echo "        python3 -m venv ${AUTO_DIR}/venv"
    echo "        ${AUTO_DIR}/venv/bin/pip install 'httpx[http2]' x_client_transaction_id"
    exit 1
fi
export VENV_PY  # so the embedded claude prompt and post_tweet.py invocation see it

# Make sure post-log.jsonl exists so Claude can read it on first run.
touch "$POST_LOG"

cd "$PROMO_DIR"

# The prompt is intentionally compact. task.md is the source of truth — we
# only tell Claude (a) where to look, (b) how to post, (c) where to log, and
# (d) the hard constraints that override anything in task.md.
read -r -d '' PROMPT <<'PROMPT_EOF' || true
You are running ONE iteration of the SentinelCT promo loop.

WORKING DIRECTORY: /home/arisedev/promoSentinel

Step 1. Read /home/arisedev/promoSentinel/task.md in full.
Step 2. Read /home/arisedev/promoSentinel/messaging/do-not-say.md, voice-and-tone.md, and links-and-handles.md (the guardrail files task.md tells you to re-read every run).
Step 3. Read /home/arisedev/promoSentinel/automation/post-log.jsonl to see prior posts and skips. Use it for cooldown / voice-alternation / angle-rotation decisions exactly as task.md §2 step 2 and §3 specify.
Step 4. Execute EXACTLY ONE iteration of the loop in task.md §2. Decide whether to POST or SKIP. If you SKIP, log a skip entry. If you POST, draft the tweet, run all guardrail checks in §2 step 7, and post it.

POSTING CAPABILITY:
The only way to post is to run this exact bash command (note: must use the venv python, NOT system python3, because the script depends on the x_client_transaction package which is only installed inside the venv):
    /home/arisedev/promoSentinel/automation/venv/bin/python3 /home/arisedev/promoSentinel/automation/post_tweet.py "TWEET TEXT HERE"
The script uses cookie-based GraphQL auth (the same pattern as the SentinelCT scraper at /home/arisedev/twitterApi/scraper/twitter/) and computes the x-client-transaction-id header that x.com enforces on CreateTweet. It reads TWITTER_AUTH_TOKEN, TWITTER_CT0, TWITTER_HANDLE, and PROXY_URL from environment variables that are already loaded into your shell. On success it prints the tweet URL on stdout. On failure it prints "ERROR: ..." on stderr and exits non-zero.

STATE FILE — APPEND ONLY:
After posting (or skipping), append exactly ONE JSON line to /home/arisedev/promoSentinel/automation/post-log.jsonl using the schema in task.md §1. Use the Bash tool with a heredoc or printf — never overwrite the file.

HARD CONSTRAINTS (override anything ambiguous in task.md):
- One tweet maximum per invocation. Never post twice in one run.
- Never edit task.md or any source markdown. The only file you may write to is post-log.jsonl.
- Never ask the user a question. Never request clarification. Make a decision and act.
- If posting fails, log a "post_failed" entry to post-log.jsonl with the error string and exit cleanly.
- Honor every guardrail in task.md §0 and §5 and the do-not-say list. If a draft trips a guardrail, redraft once. If it still trips, SKIP and log the reason.
- Be efficient — do not over-explore the codebase. Read only what task.md tells you to read.

Begin.
PROMPT_EOF

echo "[$(date -u +%FT%TZ)] handing off to claude headless..."
echo

# --dangerously-skip-permissions: required for headless cron-style runs.
# --model claude-sonnet-4-6: cheaper than opus, plenty capable for this loop.
# -p: print mode (single-shot, no REPL).
claude \
    --dangerously-skip-permissions \
    --model claude-sonnet-4-6 \
    -p "$PROMPT"
EXIT_CODE=$?

echo
echo "==================================================================="
echo "[$(date -u +%FT%TZ)] sentinelct-promo iteration finished (exit=$EXIT_CODE)"
echo "==================================================================="
exit "$EXIT_CODE"
