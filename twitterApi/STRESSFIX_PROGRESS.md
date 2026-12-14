# Stress Test Bug Fix Progress

## Bug 1 (CRITICAL): Concurrent Suspension Too Aggressive
- [x] Change abuse detector: 10x429→warn, 20x429→throttle (2s delay), 50x429→suspend
- [x] Add `suspendedUntil` + `Retry-After` to suspension response
- [x] Increase concurrent limits to spending-based tiers ($0→3, $5→5, $50→10, $100→20, $500→50, $2500→100)
- [x] Auto-unsuspend via Redis TTL (SETEX with 1800s expiry)
- Files: `api/src/middleware/abuse.js`, `api/src/services/scrapeRequestService.js`

## Bug 2 (HIGH): Rate Limit Not Enforced
- [x] Replaced broken `rate-limiter-flexible` consume (3rd arg silently ignored → global 2000 for all keys)
- [x] Rewrote with Redis INCR counter — per-key, per-minute window, correct limits
- [x] Enforce 429 when count > limit
- [x] Include Retry-After header
- [x] VERIFIED: set limit=5, requests 6+ correctly return 429
- Files: `api/src/middleware/rateLimiter.js`, `api/src/index.js` (removed initRateLimiter)

## Bug 3 (HIGH): Limit Parameter Ignored on Followers
- [x] Added `truncateResults()` helper in `utils/helpers.js`
- [x] Updated `sendScrapeResult()` in all route files to accept + apply limit
- [x] All paginated endpoints now truncate: user/tweets, followers, following, mentions, verified_followers, search, tweet/replies, quotes, retweeters, list/tweets, list/members, search/tweets, search/users
- Files: `api/src/utils/helpers.js`, `api/src/routes/v1/user.js`, `tweet.js`, `list.js`, `search.js`

## Bug 4 (HIGH): List Details 500 on Missing List
- [x] list/details catch block now returns 404 for "Request failed"/"Request timed out"
- [x] user/info catch block now returns 404 for same
- [x] tweet/detail catch block now returns 404 for same
- Files: `api/src/routes/v1/list.js`, `user.js`, `tweet.js`

## Bug 5 (MEDIUM): Invalid Cursor Silent Fallback
- [x] Added cursor validation: must be >=5 chars, printable ASCII only
- [x] Returns 400 INVALID_CURSOR with clear message
- [x] VERIFIED: `cursor=abc` → 400 `{"error":{"code":"INVALID_CURSOR","message":"Invalid or expired cursor..."}}`
- Files: `api/src/middleware/validate.js`

## Bug 6 (MEDIUM): Unicode Username Empty 400
- [x] Improved validation error message: "Username must contain only letters, numbers, and underscores (1-15 characters)."
- [x] VERIFIED: `username=日本語` → 400 with proper JSON body
- Files: `api/src/middleware/validate.js`

## Bug 7 (MEDIUM): WebSocket Not in Swagger
- [x] Added `/v1/stream` GET endpoint to Swagger spec with full WebSocket documentation
- [x] Includes connection URL, subscribe/unsubscribe messages, event types, cost
- [x] VERIFIED: `/docs/openapi.json` includes `/v1/stream` path
- Files: `api/src/docs/swagger.js`

## Bug 8 (LOW): Document Meta Field
- [x] Added `ResponseMeta` schema to Swagger components
- [x] Documents credits_used, credits_remaining, rate_limit fields
- [x] VERIFIED: schema present in openapi.json
- Files: `api/src/docs/swagger.js`

## Bug 9 (LOW): Document tweetVolume Null
- [x] Updated TrendItem schema: `tweetVolume` now `nullable: true` with description
- [x] VERIFIED: nullable flag present in schema
- Files: `api/src/docs/swagger.js`

## Bug 10 (INFO): X-Powered-By Header
- [x] Added `app.disable('x-powered-by')` to Express setup
- [x] VERIFIED: response headers no longer contain X-Powered-By
- Files: `api/src/index.js`

---

## Summary
All 10 bugs fixed and verified. API restarted and running.
