const { RateLimiterRedis } = require('rate-limiter-flexible');
const config = require('../config');
const log = require('../utils/logger');

let ipLimiter = null;

/**
 * IP-level rate limit — 1000 requests/minute per IP across all keys.
 * Uses lazy initialization (Redis from app.locals).
 */
async function ipRateLimit(req, res, next) {
  const redis = req.app.locals.redis;
  if (!redis) return next();

  // Lazy init
  if (!ipLimiter) {
    ipLimiter = new RateLimiterRedis({
      storeClient: redis,
      keyPrefix: `${config.REDIS_PREFIX}iprl`,
      points: 1000,
      duration: 60,
    });
  }

  const ip = req.ip || req.headers['x-real-ip'] || '0.0.0.0';

  try {
    await ipLimiter.consume(ip);
    next();
  } catch (rlRes) {
    if (rlRes instanceof Error) return next(); // fail open on Redis error
    const retryAfter = Math.ceil(rlRes.msBeforeNext / 1000);
    res.set('Retry-After', retryAfter);
    return res.status(429).json({
      status: 'error',
      error: { code: 'IP_RATE_LIMIT', message: 'Too many requests from this IP', retryAfter },
    });
  }
}

/**
 * Abuse detection middleware — runs in v1Chain after auth + rate limit.
 * Tracks: 429 floods, brute-force 401s, multi-key per IP.
 *
 * Graduated response for 429 floods:
 *   Step 1 (<=20): Just the 429 with Retry-After — no further action
 *   Step 2 (20-49): Add 2s delay before responding (throttle)
 *   Step 3 (>=50): Suspend key for 30 minutes
 */
async function abuseDetector(req, res, next) {
  const redis = req.app.locals.redis;
  if (!redis) return next();

  const ip = req.ip || '0.0.0.0';
  const keyId = req.apiKey?._id?.toString();
  if (!keyId) return next();

  const prefix = config.REDIS_PREFIX;

  try {
    // Check if key is abuse-suspended (with TTL-based auto-unsuspend)
    const suspendedUntil = await redis.get(`${prefix}abuse:susp:${keyId}`);
    if (suspendedUntil) {
      const remaining = Math.max(0, Math.ceil((parseInt(suspendedUntil, 10) - Date.now()) / 1000));
      res.set('Retry-After', String(remaining));
      return res.status(403).json({
        status: 'error',
        error: {
          code: 'KEY_SUSPENDED',
          message: 'API key temporarily suspended due to excessive rate limit violations.',
          retryAfter: remaining,
          suspendedUntil: new Date(parseInt(suspendedUntil, 10)).toISOString(),
        },
      });
    }

    // Check if IP is blocked (brute-force)
    const blocked = await redis.get(`${prefix}abuse:block:${ip}`);
    if (blocked) {
      return res.status(403).json({
        status: 'error',
        error: { code: 'IP_BLOCKED', message: 'IP temporarily blocked due to suspicious activity' },
      });
    }

    // Track multi-key usage per IP (detect key sharing/rotation abuse)
    await redis.sadd(`${prefix}abuse:ipkeys:${ip}`, keyId);
    await redis.expire(`${prefix}abuse:ipkeys:${ip}`, 3600);
    const keyCount = await redis.scard(`${prefix}abuse:ipkeys:${ip}`);
    if (keyCount >= 5) {
      await redis.setex(`${prefix}abuse:block:${ip}`, 3600, 'multi-key');
      log.warn('Abuse: multi-key detected', { ip, keyCount });
      _sendTelegramAlert(`Multi-key abuse detected\nIP: ${ip}\nKeys used: ${keyCount}\nAction: IP blocked 1hr`);
    }
  } catch (err) {
    // Fail open on Redis errors
  }

  // Check 429 count for throttle (Step 2: delay before response)
  try {
    const violationCount = parseInt(await redis.get(`${prefix}abuse:429:${keyId}`) || '0', 10);
    if (violationCount >= 20 && violationCount < 50) {
      // Throttle: add 2s delay before proceeding
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
  } catch {}

  // Track response codes after response completes
  res.on('finish', () => {
    _trackResponseAbuse(redis, prefix, keyId, ip, res.statusCode).catch(() => {});
  });

  next();
}

/**
 * Track response-based abuse patterns (429 floods, 401 brute-force).
 *
 * Graduated 429 response:
 *   <20: no action (429 itself is the warning)
 *   20-49: throttle (handled in abuseDetector before next())
 *   >=50: suspend for 30 minutes
 */
async function _trackResponseAbuse(redis, prefix, keyId, ip, statusCode) {
  // 429 flood tracking — graduated response
  if (statusCode === 429) {
    const k = `${prefix}abuse:429:${keyId}`;
    const count = await redis.incr(k);
    if (count === 1) await redis.expire(k, 300); // 5-minute window

    if (count >= 50) {
      // Step 3: Suspend for 30 minutes
      const suspendedUntil = Date.now() + 1800000; // 30 min from now
      await redis.setex(`${prefix}abuse:susp:${keyId}`, 1800, String(suspendedUntil));
      log.warn('Abuse: auto-suspended key (50x 429 flood)', { keyId: keyId.slice(0, 8) });
      _sendTelegramAlert(`Auto-suspended key\nKey: ${keyId.slice(0, 8)}...\nReason: 50x 429 in 5min\nDuration: 30min\nAuto-unsuspend: Yes (TTL)`);
    } else if (count === 20) {
      // Step 2 start: throttle kicks in (logged once)
      log.warn('Abuse: throttling key (20x 429)', { keyId: keyId.slice(0, 8) });
      _sendTelegramAlert(`Throttling key\nKey: ${keyId.slice(0, 8)}...\nReason: 20x 429 in 5min\nAction: 2s delay on responses`);
    }
  }

  // Brute-force: 100x 401 per IP in 1hr → block IP for 1hr
  if (statusCode === 401) {
    const k = `${prefix}abuse:401:${ip}`;
    const count = await redis.incr(k);
    if (count === 1) await redis.expire(k, 3600);
    if (count >= 100) {
      await redis.setex(`${prefix}abuse:block:${ip}`, 3600, 'brute-force');
      log.warn('Abuse: brute-force IP blocked', { ip });
      _sendTelegramAlert(`Brute-force blocked\nIP: ${ip}\n401 count: ${count}\nAction: IP blocked 1hr`);
    }
  }
}

/**
 * Send Telegram alert to admin (non-blocking, fire-and-forget).
 */
function _sendTelegramAlert(message) {
  if (!config.TELEGRAM_BOT_TOKEN || !config.TELEGRAM_ADMIN_CHAT_ID) return;

  const url = `https://api.telegram.org/bot${config.TELEGRAM_BOT_TOKEN}/sendMessage`;
  fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: config.TELEGRAM_ADMIN_CHAT_ID,
      text: `\u{1F6A8} SentinelCT Alert\n\n${message}`,
    }),
  }).catch(() => {});
}

module.exports = { ipRateLimit, abuseDetector, _sendTelegramAlert };
