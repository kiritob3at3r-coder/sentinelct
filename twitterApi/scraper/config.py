"""Configuration for the Twitter scraper service."""
import os
from pathlib import Path

from dotenv import load_dotenv

# Load .env from project root (for native/dev runs; Docker injects env vars directly)
_env_path = Path(__file__).resolve().parent.parent / ".env"
if _env_path.exists():
    load_dotenv(_env_path)

# MongoDB
MONGODB_URI = os.environ.get("MONGODB_URI", "mongodb://localhost:27017/twitterapi")

# Redis
REDIS_URL = os.environ.get("REDIS_URL", "redis://localhost:6379")
REDIS_PREFIX = os.environ.get("REDIS_PREFIX", "twapi:")

# Proxy
PROXY = os.environ.get("PROXY", "")
WEBSHARE_API_KEY = os.environ.get("WEBSHARE_API_KEY", "")

# Manual proxy pinning for active pollers — overrides round-robin dedicated assignment.
# Maps polling-account username → desired proxy IP. Only applied if the account is
# an active poller AND the IP exists in the current Webshare proxy list. Falls back
# to automatic assignment otherwise.
MANUAL_POLLER_PROXIES = {
    # jackureche is explicitly pinned to 209.166.23.60 because proxy_health shows
    # it's the fastest of the dedicated pool (~400ms real avg vs 1700-2900ms on
    # the others). Don't change without checking db.proxy_health first.
    "jackureche": "209.166.23.60",
}

# IPs that must never be assigned as dedicated proxies to active pollers.
# They remain in the shared pool for on-demand/utility/reserve traffic.
BLOCKED_DEDICATED_IPS = set()

# Accounts
ACCOUNTS_FILE = os.environ.get("ACCOUNTS_FILE", "/app/accounts/accounts.json")

# Twitter
TWITTER_BEARER = os.environ.get(
    "TWITTER_BEARER",
    "AAAAAAAAAAAAAAAAAAAAANRILgAAAAAAnNwIzUejRCOuH5E6I8xnZz4puTs%3D1Zv7ttfk8LF81IUq16cHjhLTvJu4FA33AGWWjCpTnA",
)

# Encryption
ENCRYPTION_KEY = os.environ.get("ENCRYPTION_KEY", "0" * 64)
ENCRYPTION_IV = os.environ.get("ENCRYPTION_IV", "0" * 32)

# Polling intervals (seconds)
POLL_INTERVAL_HOT = int(os.environ.get("POLL_INTERVAL_HOT", "8"))
POLL_INTERVAL_STANDARD = int(os.environ.get("POLL_INTERVAL_STANDARD", "20"))

# Request worker
REQUEST_POLL_INTERVAL = float(os.environ.get("REQUEST_POLL_INTERVAL", "0.5"))

# QueryID update interval (seconds)
QUERY_ID_UPDATE_INTERVAL = int(os.environ.get("QUERY_ID_UPDATE_INTERVAL", "21600"))  # 6 hours

# Cache TTLs (seconds)
CACHE_TTL_USER = int(os.environ.get("CACHE_TTL_USER", "300"))
CACHE_TTL_TWEET = int(os.environ.get("CACHE_TTL_TWEET", "60"))
CACHE_TTL_SEARCH = int(os.environ.get("CACHE_TTL_SEARCH", "30"))
CACHE_TTL_TIMELINE = int(os.environ.get("CACHE_TTL_TIMELINE", "120"))
CACHE_TTL_FOLLOWERS = int(os.environ.get("CACHE_TTL_FOLLOWERS", "600"))

# Telegram alerts
TELEGRAM_BOT_TOKEN = os.environ.get("TELEGRAM_BOT_TOKEN", "")
TELEGRAM_ADMIN_CHAT_ID = os.environ.get("TELEGRAM_ADMIN_CHAT_ID", "")

# Health check interval (seconds)
HEALTH_CHECK_INTERVAL = int(os.environ.get("HEALTH_CHECK_INTERVAL", "3600"))  # 60 min

# Hourly report
HOURLY_REPORT_INTERVAL = int(os.environ.get("HOURLY_REPORT_INTERVAL", "3600"))

# Logging
LOG_LEVEL = os.environ.get("LOG_LEVEL", "INFO")
