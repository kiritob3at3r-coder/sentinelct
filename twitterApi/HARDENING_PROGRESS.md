# SentinelCT — Production & Security Hardening Progress

## Phase 1: Express Hardening ✅ DONE

| Feature | Status | File |
|---------|--------|------|
| Cluster mode (4 workers) | ✅ | `api/src/cluster.js` |
| Worker auto-replacement | ✅ | `api/src/cluster.js` |
| Gzip compression (>1KB, level 6) | ✅ | `api/src/index.js` |
| Graceful shutdown (30s drain) | ✅ | `api/src/index.js` |
| Cache-Control headers per route | ✅ | `api/src/index.js` |
| MongoDB pool tuning (5-50) | ✅ | `api/src/db/connection.js` |
| express.json limit 100kb | ✅ | `api/src/index.js` |
| Trust proxy (behind nginx) | ✅ | `api/src/index.js` |
| `npm start` → cluster.js | ✅ | `api/package.json` |

## Phase 2: Input Validation ✅ DONE

| Feature | Status | File |
|---------|--------|------|
| Validate username (^[A-Za-z0-9_]{1,15}$) | ✅ | `api/src/middleware/validate.js` |
| Validate userId/tweetId (numeric) | ✅ | `api/src/middleware/validate.js` |
| Validate limit (1-100) | ✅ | `api/src/middleware/validate.js` |
| Validate cursor (max 500 chars) | ✅ | `api/src/middleware/validate.js` |
| Validate query (max 500 chars) | ✅ | `api/src/middleware/validate.js` |
| Validate sort/category (enum) | ✅ | `api/src/middleware/validate.js` |
| Reject NoSQL injection ($gt $regex $where $ne etc.) | ✅ | `api/src/middleware/validate.js` |
| Reject in query, body, and route params | ✅ | `api/src/middleware/validate.js` |
| Return 400 INVALID_PARAMS | ✅ | `api/src/middleware/validate.js` |

## Phase 3: API Key Security ✅ DONE

| Feature | Status | File |
|---------|--------|------|
| SHA-256 hash storage for lookup | ✅ | `api/src/utils/helpers.js` |
| AES-256-CBC encryption for display | ✅ | `api/src/utils/helpers.js` |
| Hash-based lookup (api_keys + users) | ✅ | `api/src/middleware/auth.js` |
| Plaintext fallback for migration | ✅ | `api/src/middleware/auth.js` |
| Existing keys migrated | ✅ | Migration script ran |
| New keys auto-hashed+encrypted on register | ✅ | `api/src/routes/auth.js` |
| New keys auto-hashed+encrypted on regenerate | ✅ | `api/src/routes/auth.js` |
| apiKeyHash + apiKeyEncrypted fields on User | ✅ | `api/src/db/models/User.js` |
| keyHash + keyEncrypted fields on ApiKey | ✅ | `api/src/db/models/ApiKey.js` |
| Atomic Redis DECRBY for credit deduction | ✅ | `api/src/middleware/usageTracker.js` |
| Redis credit cache with MongoDB sync | ✅ | `api/src/middleware/creditCheck.js` |
| Never log full keys (first 8 of ID only) | ✅ | `api/src/middleware/requestLogger.js` |
| maskApiKey helper | ✅ | `api/src/utils/helpers.js` |

## Phase 4: Abuse Prevention ✅ DONE

| Feature | Status | File |
|---------|--------|------|
| IP rate limit (1000/min per IP) | ✅ | `api/src/middleware/abuse.js` |
| Auto-suspend: 10x 429 in 5min → suspend 30min | ✅ | `api/src/middleware/abuse.js` |
| Brute-force: 100x 401/IP → block 1hr | ✅ | `api/src/middleware/abuse.js` |
| Multi-key detection: 5+ keys/IP → block 1hr | ✅ | `api/src/middleware/abuse.js` |
| Telegram alerts on abuse events | ✅ | `api/src/middleware/abuse.js` |
| isSuspended field on User model | ✅ | `api/src/db/models/User.js` |

## Phase 5: Standardized Errors ✅ DONE

| Error Code | HTTP | Description | File |
|------------|------|-------------|------|
| MISSING_API_KEY | 401 | No X-API-Key header | `auth.js` |
| INVALID_API_KEY | 401 | Key not found | `auth.js` |
| KEY_SUSPENDED | 403 | Key suspended | `auth.js`, `abuse.js` |
| IP_NOT_ALLOWED | 403 | IP not whitelisted | `auth.js` |
| IP_BLOCKED | 403 | IP blocked (abuse) | `abuse.js` |
| IP_RATE_LIMIT | 429 | Per-IP rate limit | `abuse.js` |
| RATE_LIMIT_EXCEEDED | 429 | Per-key rate limit | `rateLimiter.js` |
| CREDITS_DEPLETED | 402 | No credits | `creditCheck.js` |
| INVALID_PARAMS | 400 | Bad input / injection | `validate.js` |
| NOT_FOUND | 404 | Route/resource missing | `index.js` |
| INTERNAL_ERROR | 500 | Server error | `index.js` |
| ADMIN_REQUIRED | 403 | Admin key required | `auth.js` |

All responses: `{ status: "error", error: { code, message } }`

## Phase 6: Logging ✅ DONE

| Feature | Status | File |
|---------|--------|------|
| Structured JSON to stdout | ✅ | `api/src/utils/logger.js` |
| Every request logged | ✅ | `api/src/middleware/requestLogger.js` |
| Fields: ts, method, path, status, duration, ip, keyId(8), plan | ✅ | `requestLogger.js` |
| Never log sensitive data | ✅ | `logger.js` |
| Redact: x-api-key, authorization, cookie, password, token, etc. | ✅ | `logger.js` |
| PID in every log line | ✅ | `logger.js` |
| Skip health/docs from logs | ✅ | `requestLogger.js` |

## Phase 7: Testing ✅ DONE

| Test | Result |
|------|--------|
| Health check | ✅ 200 OK |
| Auth (login/register) | ✅ Working with hash lookup |
| API key validation (hash-based) | ✅ V1 endpoint returns data |
| NoSQL injection ($gt, $regex, etc.) | ✅ 400 INVALID_PARAMS |
| Invalid username format | ✅ 400 INVALID_PARAMS |
| Missing API key | ✅ 401 MISSING_API_KEY |
| Gzip compression | ✅ Content-Encoding: gzip |
| Cluster mode (4 workers) | ✅ All 4 running |
| Worker auto-replacement | ✅ Killed worker → new one spawned |
| Structured JSON logs | ✅ Every line is valid JSON |
| Log redaction | ✅ No sensitive data in logs |
| Graceful shutdown | ✅ Workers drain connections |

---

**Completed:** 2026-04-01
**All 7 phases complete. API is production-hardened.**
