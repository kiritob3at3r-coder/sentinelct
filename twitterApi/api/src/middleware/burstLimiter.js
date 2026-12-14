const config = require('../config');
const { getRateTier } = require('../config');

/**
 * Per-second burst protection using Redis counters.
 * Token bucket: each key gets N requests per second based on lifetime spending.
 * Runs AFTER apiKeyAuth (needs req.apiKey).
 */
async function burstLimiter(req, res, next) {
  const redis = req.app.locals.redis;
  if (!redis || !req.apiKey) return next();
  if (req.apiKey.isInternal) return next(); // Internal keys bypass burst limits

  const { burst: limit } = getRateTier(req.apiKey.totalSpent || 0);
  const keyId = req.apiKey._id.toString();
  const redisKey = `${config.REDIS_PREFIX}burst:${keyId}`;

  try {
    const count = await redis.incr(redisKey);
    if (count === 1) await redis.expire(redisKey, 1);

    if (count > limit) {
      res.set('Retry-After', '1');
      return res.status(429).json({
        status: 'error',
        error: { code: 'RATE_LIMITED', message: 'Burst rate limit exceeded. Slow down.', retryAfter: 1 },
      });
    }

    next();
  } catch {
    next(); // fail open
  }
}

module.exports = { burstLimiter };
