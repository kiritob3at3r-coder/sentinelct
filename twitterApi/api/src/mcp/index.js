/**
 * MCP (Model Context Protocol) Express router.
 *
 * Mounts at /mcp. Each request:
 *   1. verifyKeyLite — read X-API-Key, look up the doc, reject 401 if bad.
 *      Read-only: does NOT touch lastUsedAt, does NOT consume rate limit,
 *      does NOT log usage. The heavy lifting still happens inside each
 *      tool's loopback /v1/* call where the full middleware chain runs.
 *   2. mcpHandler — instantiates a fresh StreamableHTTPServerTransport +
 *      McpServer per request (stateless mode), wires them together, and
 *      forwards to transport.handleRequest().
 *
 * express.json() is already mounted globally in src/index.js (line 110)
 * so we do not double-mount it here.
 */

const express = require('express');
const crypto = require('crypto');
const { StreamableHTTPServerTransport } = require('@modelcontextprotocol/sdk/server/streamableHttp.js');
const ApiKey = require('../db/models/ApiKey');
const User = require('../db/models/User');
const config = require('../config');
const { hashApiKey } = require('../utils/helpers');
const log = require('../utils/logger');
const { createMcpServer } = require('./server');
const { getAccessToken } = require('../oauth/storage');

const WWW_AUTHENTICATE =
  'Bearer realm="sentinelct", ' +
  'resource_metadata="https://sentinel-ct.fun/.well-known/oauth-protected-resource"';

function sendUnauthorized(res, message, code = -32001) {
  if (res.headersSent) return;
  res
    .status(401)
    .set('WWW-Authenticate', WWW_AUTHENTICATE)
    .json({
      jsonrpc: '2.0',
      error: { code, message },
      id: null,
    });
}

const KEY_CACHE_TTL_MS = 60_000;
const _keyCache = new Map(); // hash -> { keyDoc, expiresAt }

function _getCachedKey(hash) {
  const entry = _keyCache.get(hash);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    _keyCache.delete(hash);
    return null;
  }
  return entry.keyDoc;
}

function _setCachedKey(hash, keyDoc) {
  _keyCache.set(hash, { keyDoc, expiresAt: Date.now() + KEY_CACHE_TTL_MS });
  // Best-effort cap so we don't grow unbounded
  if (_keyCache.size > 5000) {
    const firstKey = _keyCache.keys().next().value;
    if (firstKey) _keyCache.delete(firstKey);
  }
}

/**
 * Build a synthetic keyDoc from a user document. Used by both the
 * user-key X-API-Key path and the OAuth Bearer path.
 */
function userToKeyDoc(userDoc) {
  return {
    _id: userDoc._id,
    name: userDoc.name,
    ownerEmail: userDoc.email,
    plan: userDoc.plan || 'free',
    credits: userDoc.credits,
    totalSpent: userDoc.tierSpentOverride || userDoc.totalSpent || 0,
    rateLimitOverride: userDoc.rateLimitOverride || null,
    isActive: true,
    isSuspended: false,
    _isUserKey: true,
  };
}

/**
 * Lightweight, side-effect-free key verifier.
 *
 * Accepts either:
 *   • Authorization: Bearer <opaque OAuth access token>
 *     → resolves to the user's apiKey via Redis lookup
 *   • X-API-Key: <sk_live_...>
 *     → existing direct API-key path
 *
 * Always emits a WWW-Authenticate header on 401, which is the discovery
 * trigger Claude Desktop's "Custom Connector" UI uses to start the OAuth
 * 2.1 flow (RFC 9728).
 *
 * Stashes { apiKey, keyDoc, mcpAuthMethod } on req for downstream use.
 */
async function verifyKeyLite(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    const headerApiKey = req.headers['x-api-key'];

    // ── Path 1: OAuth Bearer access token ──────────────────────────────
    if (bearer) {
      const redis = req.app.locals.redis;
      if (!redis) {
        return sendUnauthorized(res, 'Authentication backend unavailable');
      }

      const tokRecord = await getAccessToken(redis, bearer);
      if (!tokRecord) {
        return sendUnauthorized(res, 'Invalid or expired access token');
      }

      const userDoc = await User.findById(tokRecord.userId).lean();
      if (!userDoc || userDoc.isActive === false || userDoc.isSuspended === true) {
        return sendUnauthorized(res, 'Account inactive or suspended');
      }
      if (!userDoc.apiKey) {
        return sendUnauthorized(res, 'Account has no API key');
      }

      req.apiKey = userDoc.apiKey;
      req.keyDoc = userToKeyDoc(userDoc);
      req.mcpAuthMethod = 'oauth';
      return next();
    }

    // ── Path 2: legacy X-API-Key header ────────────────────────────────
    if (!headerApiKey) {
      return sendUnauthorized(res,
        'Missing credentials. Use Authorization: Bearer <token> or X-API-Key from sentinel-ct.fun.');
    }

    const keyHash = hashApiKey(headerApiKey);

    // Process-local cache check
    let keyDoc = _getCachedKey(keyHash);

    if (!keyDoc) {
      // Try api_keys collection first
      keyDoc = await ApiKey.findOne({ keyHash }).lean();

      if (!keyDoc) {
        // Fallback to users collection
        const userDoc = await User.findOne({ apiKeyHash: keyHash }).lean();
        if (userDoc && userDoc.isActive && !userDoc.isSuspended &&
            (userDoc.emailVerified || userDoc.isAdmin)) {
          keyDoc = userToKeyDoc(userDoc);
        }
      }

      if (keyDoc) _setCachedKey(keyHash, keyDoc);
    }

    if (!keyDoc) {
      return sendUnauthorized(res, 'Invalid API key.');
    }

    if (keyDoc.isActive === false || keyDoc.isSuspended === true) {
      return res.status(403).json({
        jsonrpc: '2.0',
        error: { code: -32002, message: keyDoc.suspendedReason || 'API key is suspended.' },
        id: null,
      });
    }

    req.apiKey = headerApiKey;
    req.keyDoc = keyDoc;
    req.mcpAuthMethod = 'apikey';
    return next();
  } catch (err) {
    log.error('[MCP] verifyKeyLite error', { message: err.message });
    if (!res.headersSent) {
      res.status(500).json({
        jsonrpc: '2.0',
        error: { code: -32603, message: 'Authentication service error' },
        id: null,
      });
    }
  }
}

/**
 * Per-request handler. Stateless transport so we can spin a fresh
 * server+transport pair for every call without managing session state.
 */
async function mcpHandler(req, res) {
  const requestId = crypto.randomUUID();
  const baseUrl = `http://127.0.0.1:${config.PORT}`;

  const ctx = {
    apiKey: req.apiKey,
    keyDoc: req.keyDoc,
    baseUrl,
    requestId,
  };

  let transport;
  let server;
  try {
    transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    server = createMcpServer(ctx);

    // Cleanup once the underlying response is done
    res.on('close', () => {
      try { transport.close && transport.close(); } catch { /* noop */ }
      try { server.close && server.close(); } catch { /* noop */ }
    });

    res.set('Cache-Control', 'no-store');

    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (err) {
    log.error('[MCP] handler error', { message: err.message, requestId });
    if (!res.headersSent) {
      res.status(500).json({
        jsonrpc: '2.0',
        error: { code: -32603, message: 'Internal MCP error' },
        id: null,
      });
    }
  }
}

function createMcpRouter() {
  const router = express.Router();
  router.use(verifyKeyLite);
  router.post('/', mcpHandler);
  router.get('/', mcpHandler);
  router.delete('/', mcpHandler);
  return router;
}

module.exports = { createMcpRouter };
