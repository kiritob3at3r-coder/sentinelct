/**
 * OAuth storage helpers.
 *
 * All hot-path state lives in Redis (TTL'd, prefix `twapi:`):
 *
 *   oauth:client:<client_id>      JSON  – durable client record (mirrored in Mongo)
 *   oauth:code:<code>             JSON  – 60s, single-use, GETDEL on token exchange
 *   oauth:tok:<access_token>      JSON  – 30d
 *   oauth:rtok:<refresh_token>    JSON  – 90d, single-use rotation
 *
 * The OAuthClient Mongo collection is the durable backup so client_id
 * survives Redis flushes. Codes/tokens are deliberately Redis-only —
 * if Redis restarts the OAuth flow re-runs and the user re-authorizes.
 */

const OAuthClient = require('../db/models/OAuthClient');

const PREFIX = 'twapi:oauth:';
const KEY_CLIENT = (id) => `${PREFIX}client:${id}`;
const KEY_CODE = (code) => `${PREFIX}code:${code}`;
const KEY_TOK = (tok) => `${PREFIX}tok:${tok}`;
const KEY_RTOK = (tok) => `${PREFIX}rtok:${tok}`;

async function createClient(redis, { clientId, clientName, redirectUris }) {
  const record = {
    clientId,
    clientName: clientName || '',
    redirectUris: Array.isArray(redirectUris) ? redirectUris : [],
    createdAt: new Date().toISOString(),
  };
  // Mirror to Mongo (durable)
  try {
    await OAuthClient.create({
      clientId,
      clientName: record.clientName,
      redirectUris: record.redirectUris,
    });
  } catch (err) {
    // If duplicate (extremely unlikely), surface the error
    if (err && err.code !== 11000) throw err;
  }
  // Mirror to Redis (fast hot-path)
  await redis.set(KEY_CLIENT(clientId), JSON.stringify(record));
  return record;
}

async function getClient(redis, clientId) {
  if (!clientId) return null;
  // Try Redis first
  const raw = await redis.get(KEY_CLIENT(clientId));
  if (raw) {
    try { return JSON.parse(raw); } catch { /* fall through */ }
  }
  // Fall back to Mongo and warm Redis
  const doc = await OAuthClient.findOne({ clientId }).lean();
  if (!doc) return null;
  const record = {
    clientId: doc.clientId,
    clientName: doc.clientName || '',
    redirectUris: doc.redirectUris || [],
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : null,
  };
  await redis.set(KEY_CLIENT(clientId), JSON.stringify(record));
  return record;
}

async function touchClient(clientId) {
  try {
    await OAuthClient.updateOne({ clientId }, { $set: { lastSeenAt: new Date() } });
  } catch { /* best-effort */ }
}

async function putCode(redis, code, payload, ttlSec = 60) {
  await redis.set(KEY_CODE(code), JSON.stringify(payload), 'EX', ttlSec);
}

/** Atomic single-use read. Returns null if not found. */
async function takeCode(redis, code) {
  const raw = await redis.call('GETDEL', KEY_CODE(code));
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}

async function putAccessToken(redis, token, payload, ttlSec) {
  await redis.set(KEY_TOK(token), JSON.stringify(payload), 'EX', ttlSec);
}

async function getAccessToken(redis, token) {
  if (!token) return null;
  const raw = await redis.get(KEY_TOK(token));
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}

async function deleteAccessToken(redis, token) {
  if (!token) return 0;
  return redis.del(KEY_TOK(token));
}

async function putRefreshToken(redis, token, payload, ttlSec) {
  await redis.set(KEY_RTOK(token), JSON.stringify(payload), 'EX', ttlSec);
}

async function takeRefreshToken(redis, token) {
  if (!token) return null;
  const raw = await redis.call('GETDEL', KEY_RTOK(token));
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}

async function deleteRefreshToken(redis, token) {
  if (!token) return 0;
  return redis.del(KEY_RTOK(token));
}

module.exports = {
  createClient,
  getClient,
  touchClient,
  putCode,
  takeCode,
  putAccessToken,
  getAccessToken,
  deleteAccessToken,
  putRefreshToken,
  takeRefreshToken,
  deleteRefreshToken,
};
