# Account Protection & Dynamic Scaling — Progress

## Phase 1: Per-Account Rate Ceiling ✅
- [x] Added POOL_RATE_LIMITS to rate_limiter.py (polling=120, ondemand=200, utility=100, reserve=50)
- [x] Added global per-account counter `_global_requests` + `can_request_global()` method
- [x] pool.py checks global limit + resting state before selecting account

## Phase 2: Request Jitter ✅
- [x] list_poller.py: `POLL_INTERVAL + random.uniform(0, 1)` (8-9 seconds)
- [x] request_worker.py: `random.uniform(0.05, 0.2)` before each handler call
- [x] delete_detector.py: `random.uniform(0.5, 1.5)` between items
- [x] profile_checker.py: `random.uniform(0.5, 1.5)` between items

## Phase 3: Consistent Browser Headers ✅
- [x] Defined 5 BROWSER_PROFILES in auth.py (Chrome Win/Mac/Linux, Safari Mac)
- [x] `assign_browser_profile()` randomly picks one for new accounts
- [x] Profiles assigned on load_from_file, load_from_db, add_account
- [x] Persisted to MongoDB `twitter_accounts.browserProfile` field
- [x] `build_auth_headers()` now accepts browser_profile parameter
- [x] client.py passes `account.get("browserProfile")` to headers
- [x] Headers include sec-ch-ua, accept-language, sec-fetch-* for realistic fingerprint
- [x] Verified: all 244 accounts have profiles in MongoDB

## Phase 4: Account Health Tracking ✅
- [x] Added `consecutiveErrors` and `restingUntil` to account data
- [x] `mark_error()`: tracks consecutive errors, 3+ → rest 10 minutes
- [x] `mark_rate_limited()`: tracks 429 timestamps, 2+ per hour → rest 30 minutes
- [x] `get_available_account()`: skips accounts where `restingUntil > now`
- [x] client.py calls `mark_error()` on connection errors + HTTP errors
- [x] Daily reset task at midnight UTC clears requestsToday/errorsToday/count429Today

## Phase 5: Dynamic Pool Scaling ✅
- [x] Created `resilience/pool_scaler.py` with PoolScaler class
- [x] Checks every 30 seconds: pending queue depth vs available ondemand
- [x] Scale up: borrows utility→ondemand (keep 10 utility min), then reserve→ondemand (keep 14 reserve min)
- [x] Scale down: returns borrowed accounts to original pools when queue empty
- [x] Tracks `originalPool` field for borrowed accounts
- [x] Telegram alerts on scale up/down events
- [x] Wired into main.py as background task

## Phase 6: Proxy Health Monitoring ✅
- [x] Created `resilience/proxy_health.py` with ProxyHealthMonitor
- [x] In-memory tracking: per-proxy requests, errors, rolling avg response time (last 20)
- [x] client.py reports timing + success/failure after each HTTP request
- [x] Flush to MongoDB `proxy_health` collection every 60 seconds
- [x] Slow detection: avg_response_ms > 3000ms → "slow"
- [x] Dead detection: 5+ consecutive errors → "dead" + reassign accounts
- [x] Telegram alert on dead proxy with account reassignment count
- [x] Auto-recovery: proxy recovers on next successful request

## Phase 7: List Member Drip Queue ✅
- [x] Created `workers/drip_worker.py` with DripWorker
- [x] Uses `list_member_queue` MongoDB collection
- [x] Rate limits: max 30/15min and 5/min per list-owner account
- [x] member_manager.py queues adds through drip_worker when available
- [x] Status tracking: pending → processing → done/failed
- [x] Wired into main.py, member_manager gets drip_worker reference

## Phase 8: Weekly Health Report ✅
- [x] `_weekly_report_loop()` in main.py
- [x] Runs every Sunday midnight UTC
- [x] Reports: accounts (active/resting/suspended), proxies, lists, traffic (7d), payments
- [x] Sent via Telegram

## Files Modified
- `scraper/twitter/rate_limiter.py` — POOL_RATE_LIMITS + global counter
- `scraper/twitter/auth.py` — BROWSER_PROFILES + updated build_auth_headers
- `scraper/twitter/client.py` — browser profile headers + proxy health reporting + mark_error
- `scraper/accounts/pool.py` — browserProfile assign + health tracking + resting logic
- `scraper/monitor/list_poller.py` — polling jitter
- `scraper/monitor/member_manager.py` — drip queue integration
- `scraper/workers/request_worker.py` — request jitter
- `scraper/workers/delete_detector.py` — inter-item jitter
- `scraper/workers/profile_checker.py` — inter-item jitter
- `scraper/main.py` — new workers + daily/weekly tasks

## Files Created
- `scraper/resilience/pool_scaler.py` — dynamic pool scaling
- `scraper/resilience/proxy_health.py` — proxy health monitoring
- `scraper/workers/drip_worker.py` — list member drip queue

## Verification
- [x] All Python syntax valid
- [x] Scraper starts cleanly with all new workers
- [x] Pool scaler, proxy health, drip worker all started
- [x] 244 accounts have browser profiles in MongoDB
- [x] API endpoints return 200 (user info, search, list details, trends)
- [x] Polling still flows tweets
- [x] Dashboard loads
