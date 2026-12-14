const config = require('../config');
const { getRateTier } = require('../config');

/**
 * In-memory rate limit fallback when Redis is unavailable.
 * Uses a Map of { count, expiresAt } keyed by API key ID.
 * Entries auto-expire after 60 seconds.
 */
const memoryStore = new Map();
const WINDOW_MS = 60 * 1000; // 60 seconds

// Cleanup stale entries every 30 seconds
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of memoryStore) {
    if (now >= entry.expiresAt) memoryStore.delete(key);
  }
}, 30000).unref();

function memoryIncr(keyId) {
  const now = Date.now();
  let entry = memoryStore.get(keyId);
  if (!entry || now >= entry.expiresAt) {
    entry = { count: 1, expiresAt: now + WINDOW_MS };
    memoryStore.set(keyId, entry);
    return { count: 1, ttl: 60 };
  }
  entry.count++;
  const ttl = Math.max(1, Math.ceil((entry.expiresAt - now) / 1000));
  return { count: entry.count, ttl };
}

/**
 * Lua script for atomic INCR + EXPIRE + TTL.
 * Prevents race condition where INCR creates a key but EXPIRE
 * never runs (e.g. process crash between the two calls), leaving
 * a counter that never resets.
 *
 * KEYS[1] = rate limit key
 * ARGV[1] = window duration in seconds (60)
 * Returns: { count, ttl }
 */
const INCR_SCRIPT = `
local count = redis.call('INCR', KEYS[1])
if count == 1 then
  redis.call('EXPIRE', KEYS[1], ARGV[1])
end
local ttl = redis.call('TTL', KEYS[1])
if ttl < 0 then
  redis.call('EXPIRE', KEYS[1], ARGV[1])
  ttl = tonumber(ARGV[1])
end
return {count, ttl}
`;

/**
 * Per-key rate limiter using Redis INCR counters (atomic Lua script).
 * Each key gets a 60-second window with per-tier limits.
 * Falls back to in-memory Map if Redis is unavailable (still enforces limits).
 */
async function rateLimitMiddleware(req, res, next) {
  const keyDoc = req.apiKey;
  if (!keyDoc) return next();
  if (keyDoc.isInternal) return next(); // Internal keys bypass rate limits

  const { rateLimit: tierLimit } = getRateTier(keyDoc.totalSpent || 0);
  const limit = keyDoc.rateLimitOverride || tierLimit;
  const keyId = keyDoc._id.toString();

  const redis = req.app.locals.redis;

  let count, retryAfter;

  if (redis) {
    const redisKey = `${config.REDIS_PREFIX}rl:${keyId}`;
    try {
      const [c, ttl] = await redis.eval(INCR_SCRIPT, 1, redisKey, 60);
      count = c;
      retryAfter = Math.max(ttl, 1);
    } catch (err) {
      // Redis failed — fall back to in-memory
      console.error('[RateLimit] Redis error, using in-memory fallback:', err.message);
      const mem = memoryIncr(keyId);
      count = mem.count;
      retryAfter = mem.ttl;
    }
  } else {
    // No Redis at all — use in-memory
    const mem = memoryIncr(keyId);
    count = mem.count;
    retryAfter = mem.ttl;
  }

  const resetTime = Math.ceil(Date.now() / 1000) + retryAfter;
  const remaining = Math.max(0, limit - count);

  res.set({
    'X-RateLimit-Limit': String(limit),
    'X-RateLimit-Remaining': String(remaining),
    'X-RateLimit-Reset': String(resetTime),
  });

  req.rateLimit = { limit, remaining, reset: resetTime };

  if (count > limit) {
    res.set('Retry-After', String(retryAfter));
    return res.status(429).json({
      status: 'error',
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: `Rate limit exceeded. Try again in ${retryAfter} seconds.`,
        retryAfter,
      },
    });
  }

  next();
}

module.exports = { rateLimitMiddleware };
