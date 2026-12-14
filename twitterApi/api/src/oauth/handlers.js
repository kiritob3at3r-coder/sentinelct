/**
 * OAuth 2.1 endpoint handlers.
 *
 *   POST /oauth/register             — RFC 7591 Dynamic Client Registration
 *   GET  /oauth/register             — human-readable info
 *   POST /oauth/authorize/complete   — JWT-protected, finalises consent
 *   POST /oauth/token                — authorization_code + refresh_token
 *   POST /oauth/revoke               — RFC 7009
 *
 * Public clients only — no client_secret. PKCE (S256) is mandatory at
 * the authorization endpoint, so the token exchange is what enforces
 * the proof-of-possession.
 *
 * The minted access token is opaque (not a JWT). On every /mcp request
 * verifyKeyLite reads `twapi:oauth:tok:<token>`, resolves the bound
 * `userId`, and looks up `user.apiKey`. This means a user regenerating
 * their API key through /auth/regenerate-key is automatically reflected
 * here without invalidating the OAuth grants.
 */

const crypto = require('crypto');
const User = require('../db/models/User');
const log = require('../utils/logger');
const storage = require('./storage');

const ACCESS_TOKEN_TTL_SEC = 30 * 24 * 60 * 60;     // 30 days
const REFRESH_TOKEN_TTL_SEC = 90 * 24 * 60 * 60;    // 90 days
const CODE_TTL_SEC = 60;
const REGISTRATION_RATE_LIMIT = 30; // requests/min/IP

const ALLOWED_SCOPES = new Set(['mcp']);

// ─── Utility helpers ──────────────────────────────────────────────────

function randomToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex');
}

function base64UrlSha256(input) {
  return crypto.createHash('sha256').update(input).digest('base64url');
}

function isValidRedirectUri(uri) {
  if (typeof uri !== 'string' || uri.length === 0 || uri.length > 2048) return false;
  let parsed;
  try { parsed = new URL(uri); } catch { return false; }
  // Allow https://, or http://localhost (any port) for dev
  if (parsed.protocol === 'https:') return true;
  if (parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')) {
    return true;
  }
  return false;
}

function normaliseScope(scope) {
  if (!scope) return 'mcp';
  const parts = String(scope).trim().split(/\s+/).filter(Boolean);
  for (const p of parts) {
    if (!ALLOWED_SCOPES.has(p)) {
      const err = new Error(`unsupported scope: ${p}`);
      err.oauthError = 'invalid_scope';
      throw err;
    }
  }
  return parts.join(' ') || 'mcp';
}

function oauthError(res, status, code, description) {
  return res.status(status).json({ error: code, error_description: description });
}

// Per-IP sliding window for /oauth/register abuse protection.
async function rateLimitRegister(redis, ip) {
  if (!redis) return true;
  try {
    const key = `twapi:oauth:reg_rl:${ip}`;
    const count = await redis.incr(key);
    if (count === 1) await redis.expire(key, 60);
    return count <= REGISTRATION_RATE_LIMIT;
  } catch {
    // Fail open
    return true;
  }
}

// ─── Handlers ─────────────────────────────────────────────────────────

/**
 * POST /oauth/register — RFC 7591
 *
 * Body: { client_name, redirect_uris: [string], ... }
 * Returns: { client_id, client_id_issued_at, redirect_uris, client_name,
 *            client_secret_expires_at: 0, token_endpoint_auth_method: "none" }
 */
async function dynamicClientRegistration(req, res) {
  try {
    const redis = req.app.locals.redis;
    const ip = req.ip || req.headers['x-forwarded-for'] || 'unknown';
    const allowed = await rateLimitRegister(redis, ip);
    if (!allowed) {
      return oauthError(res, 429, 'too_many_requests', 'Registration rate limit exceeded');
    }

    const body = req.body || {};
    const clientName = typeof body.client_name === 'string'
      ? body.client_name.slice(0, 200)
      : '';
    const redirectUris = Array.isArray(body.redirect_uris) ? body.redirect_uris : [];

    if (redirectUris.length === 0 || redirectUris.length > 8) {
      return oauthError(res, 400, 'invalid_redirect_uri',
        'redirect_uris must be a non-empty array of up to 8 https:// URLs');
    }
    for (const uri of redirectUris) {
      if (!isValidRedirectUri(uri)) {
        return oauthError(res, 400, 'invalid_redirect_uri',
          `redirect_uri not allowed: ${uri}`);
      }
    }

    const clientId = `mcp_${randomToken(16)}`;
    const record = await storage.createClient(redis, {
      clientId,
      clientName,
      redirectUris,
    });

    return res.status(201).json({
      client_id: record.clientId,
      client_id_issued_at: Math.floor(Date.now() / 1000),
      client_secret_expires_at: 0,
      client_name: record.clientName,
      redirect_uris: record.redirectUris,
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
      scope: 'mcp',
    });
  } catch (err) {
    log.error('[OAuth] register error', { message: err.message });
    return oauthError(res, 500, 'server_error', 'Registration failed');
  }
}

/**
 * GET /oauth/register — small JSON describing the endpoint for humans
 * who hit it in a browser.
 */
function registrationDocs(req, res) {
  res.json({
    endpoint: '/oauth/register',
    method: 'POST',
    description: 'OAuth 2.1 Dynamic Client Registration (RFC 7591)',
    example_body: {
      client_name: 'My MCP Client',
      redirect_uris: ['https://example.com/oauth/callback'],
    },
  });
}

/**
 * POST /oauth/authorize/complete — JWT-protected (mounted with jwtAuth)
 *
 * Called by the frontend consent screen after the user clicks Approve.
 * Mints a one-shot authorization code bound to (user, client, redirect_uri,
 * code_challenge) and returns the redirect URL the browser should navigate
 * to.
 */
async function completeAuthorize(req, res) {
  try {
    const redis = req.app.locals.redis;
    const {
      client_id: clientId,
      redirect_uri: redirectUri,
      code_challenge: codeChallenge,
      code_challenge_method: codeChallengeMethod,
      state,
      scope: requestedScope,
    } = req.body || {};

    if (!clientId || !redirectUri || !codeChallenge) {
      return oauthError(res, 400, 'invalid_request',
        'client_id, redirect_uri, code_challenge are required');
    }
    if (codeChallengeMethod && codeChallengeMethod !== 'S256') {
      return oauthError(res, 400, 'invalid_request',
        'code_challenge_method must be S256');
    }

    let scope;
    try { scope = normaliseScope(requestedScope); }
    catch (err) { return oauthError(res, 400, err.oauthError || 'invalid_scope', err.message); }

    const client = await storage.getClient(redis, clientId);
    if (!client) {
      return oauthError(res, 400, 'invalid_client', 'Unknown client_id');
    }
    if (!client.redirectUris.includes(redirectUri)) {
      return oauthError(res, 400, 'invalid_redirect_uri',
        'redirect_uri does not match a registered URI');
    }

    const user = await User.findById(req.userId).select('isActive isSuspended apiKey').lean();
    if (!user || user.isActive === false || user.isSuspended === true || !user.apiKey) {
      return oauthError(res, 403, 'access_denied',
        'Account is not active or has no API key');
    }

    const code = randomToken(32);
    await storage.putCode(redis, code, {
      userId: String(user._id),
      clientId,
      redirectUri,
      codeChallenge,
      codeChallengeMethod: 'S256',
      scope,
    }, CODE_TTL_SEC);

    const sep = redirectUri.includes('?') ? '&' : '?';
    const redirectUrl = `${redirectUri}${sep}code=${encodeURIComponent(code)}` +
      (state ? `&state=${encodeURIComponent(state)}` : '');

    return res.json({ redirectUrl });
  } catch (err) {
    log.error('[OAuth] completeAuthorize error', { message: err.message });
    return oauthError(res, 500, 'server_error', 'Authorize failed');
  }
}

/**
 * POST /oauth/token — RFC 6749
 *
 * grant_type=authorization_code
 *   { code, redirect_uri, client_id, code_verifier }
 *
 * grant_type=refresh_token
 *   { refresh_token, client_id }
 *
 * Returns: { access_token, token_type: "Bearer", expires_in, refresh_token, scope }
 */
async function tokenEndpoint(req, res) {
  try {
    const redis = req.app.locals.redis;
    const body = req.body || {};
    const grantType = body.grant_type;

    if (grantType === 'authorization_code') {
      const {
        code,
        redirect_uri: redirectUri,
        client_id: clientId,
        code_verifier: codeVerifier,
      } = body;

      if (!code || !redirectUri || !clientId || !codeVerifier) {
        return oauthError(res, 400, 'invalid_request',
          'code, redirect_uri, client_id, code_verifier are required');
      }

      const codeRecord = await storage.takeCode(redis, code);
      if (!codeRecord) {
        return oauthError(res, 400, 'invalid_grant', 'Authorization code expired or already used');
      }
      if (codeRecord.clientId !== clientId) {
        return oauthError(res, 400, 'invalid_grant', 'client_id mismatch');
      }
      if (codeRecord.redirectUri !== redirectUri) {
        return oauthError(res, 400, 'invalid_grant', 'redirect_uri mismatch');
      }

      // PKCE: SHA256(verifier) base64url == code_challenge
      const expected = base64UrlSha256(codeVerifier);
      if (expected !== codeRecord.codeChallenge) {
        return oauthError(res, 400, 'invalid_grant', 'PKCE verification failed');
      }

      const accessToken = randomToken(32);
      const refreshToken = randomToken(40);
      const issuedAt = Math.floor(Date.now() / 1000);

      const tokenRecord = {
        userId: codeRecord.userId,
        clientId: codeRecord.clientId,
        scope: codeRecord.scope,
        issuedAt,
        expiresAt: issuedAt + ACCESS_TOKEN_TTL_SEC,
      };
      await storage.putAccessToken(redis, accessToken, tokenRecord, ACCESS_TOKEN_TTL_SEC);
      await storage.putRefreshToken(redis, refreshToken, {
        userId: codeRecord.userId,
        clientId: codeRecord.clientId,
        scope: codeRecord.scope,
        accessToken,
        issuedAt,
      }, REFRESH_TOKEN_TTL_SEC);

      storage.touchClient(clientId).catch(() => {});

      return res.json({
        access_token: accessToken,
        token_type: 'Bearer',
        expires_in: ACCESS_TOKEN_TTL_SEC,
        refresh_token: refreshToken,
        scope: codeRecord.scope,
      });
    }

    if (grantType === 'refresh_token') {
      const { refresh_token: refreshToken, client_id: clientId } = body;
      if (!refreshToken || !clientId) {
        return oauthError(res, 400, 'invalid_request',
          'refresh_token and client_id are required');
      }

      const rRecord = await storage.takeRefreshToken(redis, refreshToken);
      if (!rRecord) {
        return oauthError(res, 400, 'invalid_grant', 'Refresh token expired or already used');
      }
      if (rRecord.clientId !== clientId) {
        return oauthError(res, 400, 'invalid_grant', 'client_id mismatch');
      }

      // Invalidate the access token bound to the old refresh token (rotation)
      if (rRecord.accessToken) {
        await storage.deleteAccessToken(redis, rRecord.accessToken).catch(() => {});
      }

      const accessToken = randomToken(32);
      const newRefreshToken = randomToken(40);
      const issuedAt = Math.floor(Date.now() / 1000);

      await storage.putAccessToken(redis, accessToken, {
        userId: rRecord.userId,
        clientId: rRecord.clientId,
        scope: rRecord.scope,
        issuedAt,
        expiresAt: issuedAt + ACCESS_TOKEN_TTL_SEC,
      }, ACCESS_TOKEN_TTL_SEC);
      await storage.putRefreshToken(redis, newRefreshToken, {
        userId: rRecord.userId,
        clientId: rRecord.clientId,
        scope: rRecord.scope,
        accessToken,
        issuedAt,
      }, REFRESH_TOKEN_TTL_SEC);

      return res.json({
        access_token: accessToken,
        token_type: 'Bearer',
        expires_in: ACCESS_TOKEN_TTL_SEC,
        refresh_token: newRefreshToken,
        scope: rRecord.scope,
      });
    }

    return oauthError(res, 400, 'unsupported_grant_type',
      `grant_type ${grantType} is not supported`);
  } catch (err) {
    log.error('[OAuth] token error', { message: err.message });
    return oauthError(res, 500, 'server_error', 'Token exchange failed');
  }
}

/**
 * POST /oauth/revoke — RFC 7009
 * Always returns 200 per RFC, even for unknown tokens.
 */
async function revokeEndpoint(req, res) {
  try {
    const redis = req.app.locals.redis;
    const { token, token_type_hint: hint } = req.body || {};
    if (!token) return res.status(200).end();

    if (hint === 'refresh_token') {
      await storage.deleteRefreshToken(redis, token).catch(() => {});
      await storage.deleteAccessToken(redis, token).catch(() => {});
    } else {
      // default hint = access_token
      await storage.deleteAccessToken(redis, token).catch(() => {});
      await storage.deleteRefreshToken(redis, token).catch(() => {});
    }
    return res.status(200).end();
  } catch {
    // Per RFC 7009 we always succeed
    return res.status(200).end();
  }
}

module.exports = {
  dynamicClientRegistration,
  registrationDocs,
  completeAuthorize,
  tokenEndpoint,
  revokeEndpoint,
};
