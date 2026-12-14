# Security Audit Fix Progress

## Fix 1 (P0): Rate Limiter In-Memory Fallback
- [x] Added in-memory Map fallback when Redis INCR throws
- [x] Still enforces limits (not fail-open) during Redis outage
- [x] Automatic stale entry cleanup every 30s
- [x] VERIFIED: modules load, API starts cleanly
- Files: `api/src/middleware/rateLimiter.js`

## Fix 2 (P1): CORS Restriction
- [x] Single path-aware middleware: checks `req.path` prefix
- [x] `/v1/*` and public routes (docs, health, sitemap): open to any origin
- [x] `/auth/*` and `/admin/*`: restricted to sentinel-ct.fun + localhost dev
- [x] VERIFIED: evil origin gets no CORS headers on /auth/, gets headers on /v1/
- Files: `api/src/middleware/cors.js`, `api/src/index.js`

## Fix 3 (P1): JWT Refresh Token System
- [x] Access token: 24h expiry (down from 30d) via `signAccessToken()`
- [x] Refresh token: 80-char random hex, hashed with SHA-256 in DB
- [x] POST /auth/refresh-token endpoint: validates hash, rotates both tokens
- [x] Revoke refresh tokens on password change and password reset
- [x] Frontend: login/register store refreshToken in localStorage
- [x] Frontend: auth.jsx auto-refreshes on 401, admin.js does too
- [x] VERIFIED: endpoint returns correct error for invalid token
- Files: `api/src/routes/auth.js`, `api/src/db/models/User.js`, `frontend/lib/auth.jsx`, `frontend/lib/admin.js`

## Fix 4 (P1): Login Brute Force Protection
- [x] Per-email Redis counter with progressive lockout
- [x] Schedule: 5→10s, 10→30s, 15→60s, 20→1h, 30→12h, 50→24h
- [x] Records failure on wrong password, non-existent user, suspended account
- [x] Clears counter on successful login
- [x] Returns 429 TOO_MANY_ATTEMPTS with Retry-After header
- Files: `api/src/routes/auth.js`

## Fix 5 (P1): Email Verification Enforcement
- [x] apiKeyAuth now checks `emailVerified` on User collection keys
- [x] Returns 403 EMAIL_NOT_VERIFIED with resend instructions
- [x] api_keys collection (legacy) unaffected — no email to verify
- Files: `api/src/middleware/auth.js`

## Fix 6 (P2): Random AES IV Per Encryption
- [x] encryptApiKey generates random 16-byte IV per call
- [x] Output format: `iv_hex:ciphertext_hex`
- [x] decryptApiKey detects format by `:` presence
- [x] Backward compatible: old static-IV values still decrypt
- [x] VERIFIED: same key → different ciphertexts, both decrypt correctly
- Files: `api/src/utils/helpers.js`

## Fix 7 (P2): Gitignore Sensitive Files
- [x] Added: CLAUDE.md, ADMIN.md, *PROGRESS*.md
- [x] Added: frontend/.next/, frontend/out/, frontend/node_modules/
- [x] Added: *.log, logs/
- Files: `.gitignore`

---

## Summary
7/7 fixes completed. API restarted and running. Frontend built and restarted.
