# Stress Test V2 — Bug Fixes Progress

## BUG-2: Public list endpoints return 200 for non-existent lists ✅ (fixed twice)
**File:** `api/src/routes/v1/list.js`
**Problem:** First fix (`isEmptyResult()`) didn't work because the scraper constructs response objects with `listId` baked in, so the object is never truly "empty". The check `if (!result.listId && !result.id) return true` always passed because `listId` was present.
**Fix (v2):** Replaced `isEmptyResult()` with `isListNotFound()` that checks `if ('name' in result && !result.name) return true` — a non-existent list always has an empty/falsy `name`. Applied to all 3 endpoints (`/details`, `/tweets`, `/members`).
**Verified:** `curl /v1/list/details?listId=9999999999999` returns 404.

## BUG-3: Invalid cursor returns 200 silently ✅
**File:** `api/src/middleware/validate.js`
**Problem:** Cursor min length was 5 chars. Garbage like "INVALIDGARBAGE123" (18 chars) passed validation and the scraper silently returned page 1 data.
**Fix:** Raised cursor min length from 5 to 20. Real Twitter cursors are 30+ characters.

## BUG-7: False CREDITS_DEPLETED on valid account ✅
**Files:** `api/src/middleware/creditCheck.js`, `api/src/middleware/usageTracker.js`
**Problem:** After server restart, Redis credit cache was stale (or missing). If Redis had a stale 0 value (not a cache miss), creditCheck returned 402 without verifying MongoDB. Also, `decrby` in usageTracker could drive Redis negative, creating persistent stale state.
**Fix:**
1. `creditCheck.js`: Added `_loadCreditsFromDB()` helper that queries MongoDB directly. When Redis returns 0 or negative, double-checks MongoDB before returning 402. If MongoDB has credits, self-heals Redis and proceeds.
2. `usageTracker.js`: After `decrby`, if result is negative, floors Redis at 0 to prevent cascading stale state.

## BUG-9: WebSocket 401 for all valid API keys ✅
**File:** `api/src/ws/streamServer.js`
**Problem:** WS auth only checked `ApiKey.findOne({ key: apiKey })` — plaintext lookup in the `api_keys` collection only. User-registered keys are stored in the `users` collection with hash-based lookup, so they always got 401.
**Fix:** Mirrored REST auth logic: hash-first lookup in `api_keys` collection, then fallback to `users` collection with both hash and plaintext lookup. Added `User` model and `hashApiKey` imports.
**Verified:**
- Local: `ws://localhost:3200/v1/stream?apiKey=sk_live_...` connects and receives welcome message.
- Through nginx: `wss://sentinel-ct.fun/v1/stream?apiKey=sk_live_...` connects and receives welcome message.
- Subscribe: `{"type":"subscribe","usernames":["elonmusk"]}` returns subscription confirmation.
