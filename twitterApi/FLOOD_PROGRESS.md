# SentinelCT — Flood Protection Progress

## Phase 1: Per-Key Concurrent Scrape Limit ✅ DONE

| Feature | Status | File |
|---------|--------|------|
| Redis `scrape_pending:{keyId}` tracking | ✅ | `api/src/services/scrapeRequestService.js` |
| INCR on scrape start, DECR in finally block | ✅ | `api/src/services/scrapeRequestService.js` |
| Plan-based limits (Free:1, Starter:3, Pro:5, Enterprise:10) | ✅ | `api/src/config.js` |
| 60s TTL safety net on counter keys | ✅ | `api/src/services/scrapeRequestService.js` |
| Stale cache fallback when over limit | ✅ | `api/src/services/scrapeRequestService.js` |
| 429 SERVICE_BUSY if no cache available | ✅ | `api/src/utils/errors.js` |

## Phase 2: Global Scrape Queue ✅ DONE

| Feature | Status | File |
|---------|--------|------|
| Redis `scrape_queue_size` counter | ✅ | `api/src/services/scrapeRequestService.js` |
| Max 50 pending scrapes globally | ✅ | `api/src/config.js` (GLOBAL_SCRAPE_LIMIT) |
| Priority ordering by plan tier | ✅ | `api/src/config.js` (PLAN_PRIORITY) |
| Enterprise/Pro bypass when global full | ✅ | `api/src/services/scrapeRequestService.js` |
| Free/Starter get stale cache or 429 | ✅ | `api/src/services/scrapeRequestService.js` |

## Phase 3: Per-Second Burst Protection ✅ DONE

| Feature | Status | File |
|---------|--------|------|
| Token bucket via Redis INCR + 1s TTL | ✅ | `api/src/middleware/burstLimiter.js` |
| Plan-based limits (Free:2/s, Starter:10/s, Pro:30/s, Enterprise:100/s) | ✅ | `api/src/config.js` (BURST_LIMITS) |
| 429 RATE_LIMITED with Retry-After:1 | ✅ | `api/src/middleware/burstLimiter.js` |
| Integrated into v1Chain middleware | ✅ | `api/src/index.js` |
| Fail-open on Redis errors | ✅ | `api/src/middleware/burstLimiter.js` |

## Phase 4: Smart Cache Fallback ✅ DONE

| Feature | Status | File |
|---------|--------|------|
| getStaleCachedUser (ignores TTL) | ✅ | `api/src/services/cacheService.js` |
| getStaleCachedUserById (ignores TTL) | ✅ | `api/src/services/cacheService.js` |
| getStaleCachedTweet (ignores TTL) | ✅ | `api/src/services/cacheService.js` |
| getStaleRecentTweets (ignores TTL) | ✅ | `api/src/services/cacheService.js` |
| X-Cache: stale header on stale responses | ✅ | All route files |
| X-Cache-Age header (seconds) | ✅ | All route files |
| Fallback on scrape timeout/error too | ✅ | `api/src/services/scrapeRequestService.js` |

## Phase 5: Testing ✅ DONE

| Test | Result |
|------|--------|
| All 4 workers start with flood protection | ✅ All modules loaded OK |
| Burst limiter creates Redis keys (`twapi:burst:*`) | ✅ Verified |
| Concurrent tracking Redis keys (`twapi:scrape_pending:*`) | ✅ INCR/DECR working, returns to 0 |
| Global queue tracking (`twapi:scrape_queue_size`) | ✅ Created and decremented correctly |
| Concurrent limit enforcement (429 SERVICE_BUSY) | ✅ `{"code":"SERVICE_BUSY","message":"CONCURRENT_LIMIT: limit 10 exceeded","retryAfter":2}` |
| Stale cache fallback (X-Cache: stale) | ✅ Returns cached data with X-Cache: stale header |
| X-Cache-Age header (seconds since cached) | ✅ Correct age in seconds |
| SERVICE_BUSY Retry-After header | ✅ Retry-After: 2 |
| Normal requests unaffected | ✅ 200 OK, correct data |
| Health check | ✅ 200 OK |

---

## Files Modified

- `api/src/config.js` — Added BURST_LIMITS, CONCURRENT_LIMITS, GLOBAL_SCRAPE_LIMIT, PLAN_PRIORITY
- `api/src/middleware/burstLimiter.js` — NEW: per-second burst limiter middleware
- `api/src/services/cacheService.js` — Added 4 stale cache functions
- `api/src/services/scrapeRequestService.js` — Added scrapeWithFloodProtection wrapper
- `api/src/utils/errors.js` — Added serviceBusy helper
- `api/src/index.js` — Added burstLimiter to v1Chain
- `api/src/routes/v1/user.js` — All 10 endpoints use scrapeWithFloodProtection
- `api/src/routes/v1/tweet.js` — All 6 endpoints use scrapeWithFloodProtection
- `api/src/routes/v1/search.js` — All 2 endpoints use scrapeWithFloodProtection
- `api/src/routes/v1/list.js` — All 2 endpoints use scrapeWithFloodProtection
- `api/src/routes/v1/trend.js` — 1 endpoint uses scrapeWithFloodProtection

---

**Completed:** 2026-04-01
**All 5 phases complete. Flood protection is active.**
