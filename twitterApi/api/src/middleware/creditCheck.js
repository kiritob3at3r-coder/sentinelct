const crypto = require('crypto');
const config = require('../config');
const log = require('../utils/logger');
const User = require('../db/models/User');

/**
 * Credit check middleware — uses Redis for fast atomic checks.
 * Falls back to MongoDB credits if Redis cache miss.
 * Self-heals stale Redis values by double-checking MongoDB before returning 402.
 * Rejects request if credits depleted (402).
 */
async function creditCheck(req, res, next) {
  const keyDoc = req.apiKey;
  if (!keyDoc) return next();
  if (keyDoc.isInternal) return next(); // Internal keys bypass credit check

  // Admin keys bypass credit check
  const rawKey = req.headers['x-api-key'];
  if (rawKey && config.ADMIN_API_KEY && rawKey.length === config.ADMIN_API_KEY.length &&
      crypto.timingSafeEqual(Buffer.from(rawKey), Buffer.from(config.ADMIN_API_KEY))) return next();

  const redis = req.app.locals.redis;
  const keyId = keyDoc._id.toString();
  const prefix = config.REDIS_PREFIX;
  const redisKey = `${prefix}credits:${keyId}`;

  try {
    let credits;

    if (redis) {
      // Try Redis first (fast path)
      const cached = await redis.get(redisKey);
      if (cached !== null) {
        credits = parseInt(cached, 10);
      } else {
        // Cache miss — load from MongoDB and populate Redis
        credits = await _loadCreditsFromDB(req, keyDoc);
        await redis.set(redisKey, credits, 'EX', 3600);
      }

      // Self-heal: if Redis says 0 or negative, double-check MongoDB
      // This handles stale Redis data after restarts or manual credit additions
      if (credits <= 0) {
        const dbCredits = await _loadCreditsFromDB(req, keyDoc);
        if (dbCredits > 0) {
          // Redis was stale — fix it and proceed
          log.info(`[CreditCheck] Self-healed stale Redis for key ${keyId.slice(0, 8)}: Redis=${credits}, MongoDB=${dbCredits}`);
          await redis.set(redisKey, dbCredits, 'EX', 3600);
          credits = dbCredits;
        }
      }
    } else {
      // No Redis — fall back to MongoDB value
      credits = await _loadCreditsFromDB(req, keyDoc);
    }

    if (credits <= 0) {
      return res.status(402).json({
        status: 'error',
        error: {
          code: 'CREDITS_DEPLETED',
          message: 'Credit balance depleted. Purchase more credits to continue.',
        },
      });
    }

    // For api_keys collection: check billing cycle reset
    if (!req.isUserKey && keyDoc.billingCycleStart) {
      const now = new Date();
      const cycleStart = keyDoc.billingCycleStart;
      const monthMs = 30 * 24 * 60 * 60 * 1000;

      if (now - cycleStart > monthMs) {
        const ApiKey = require('../db/models/ApiKey');
        const newCredits = keyDoc.creditsMonthly || config.PLAN_CREDITS[keyDoc.plan] || 100;
        await ApiKey.updateOne({ _id: keyDoc._id }, {
          $set: { creditsUsedThisMonth: 0, billingCycleStart: now, credits: newCredits },
        });
        if (redis) await redis.set(redisKey, newCredits, 'EX', 3600);
      }
    }

    next();
  } catch (err) {
    log.error('[CreditCheck] Error', { message: err.message });
    // Fail open — don't block requests on credit check errors
    next();
  }
}

/**
 * Load current credits from MongoDB (source of truth).
 * Handles both user-collection keys and api_keys collection.
 */
async function _loadCreditsFromDB(req, keyDoc) {
  try {
    if (req.isUserKey) {
      const user = await User.findById(keyDoc._id).select('credits').lean();
      return (user && user.credits) || 0;
    } else {
      const ApiKey = require('../db/models/ApiKey');
      const key = await ApiKey.findById(keyDoc._id).select('credits').lean();
      return (key && key.credits) || 0;
    }
  } catch {
    // Fallback to the keyDoc snapshot from auth middleware
    return keyDoc.credits || 0;
  }
}

module.exports = { creditCheck };
