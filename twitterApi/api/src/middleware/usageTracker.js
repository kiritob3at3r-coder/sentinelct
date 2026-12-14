const ApiKey = require('../db/models/ApiKey');
const User = require('../db/models/User');
const UsageLog = require('../db/models/UsageLog');
const config = require('../config');

/**
 * Track usage and deduct credits after response.
 * Uses atomic Redis DECRBY for credit deduction (race-condition-safe).
 * Falls back to MongoDB $inc if Redis unavailable.
 */
function usageTracker(creditType = 'minimum') {
  const costPerItem = config.CREDITS[creditType] || config.CREDITS.minimum;

  return (req, res, next) => {
    const originalJson = res.json.bind(res);
    const startTime = Date.now();

    res.json = function (body) {
      const responseTime = Date.now() - startTime;
      const statusCode = res.statusCode;

      // Only charge credits on successful responses
      if (statusCode >= 200 && statusCode < 300 && body && body.status === 'success') {
        const resultCount = _countResults(body.data);
        const creditsCharged = Math.max(
          resultCount * costPerItem,
          config.CREDITS.minimum
        );

        if (req.apiKey) {
          const keyId = req.apiKey._id.toString();
          const redis = req.app.locals.redis;
          const prefix = config.REDIS_PREFIX;
          const redisKey = `${prefix}credits:${keyId}`;

          // Atomic Redis DECRBY (fire-and-forget, floor at 0)
          if (redis) {
            redis.decrby(redisKey, creditsCharged).then((newVal) => {
              // If Redis went negative, floor at 0 to prevent false stale state
              if (newVal < 0) redis.set(redisKey, 0, 'EX', 3600).catch(() => {});
            }).catch(() => {});
          }

          // Also update MongoDB (non-blocking, for persistence)
          if (req.isUserKey) {
            User.updateOne(
              { _id: req.apiKey._id },
              { $inc: { credits: -creditsCharged } }
            ).catch(() => {});
          } else {
            ApiKey.updateOne(
              { _id: req.apiKey._id },
              {
                $inc: {
                  credits: -creditsCharged,
                  creditsUsedThisMonth: creditsCharged,
                },
              }
            ).catch(() => {});
          }

          // Add credit info to response
          const remaining = Math.max(0, (req.apiKey.credits || 0) - creditsCharged);
          body.meta = {
            ...body.meta,
            credits_used: creditsCharged,
            credits_remaining: remaining,
            rate_limit: req.rateLimit || {},
          };

          res.set({
            'X-Credits-Used': creditsCharged,
            'X-Credits-Remaining': remaining,
          });

          // Log usage (non-blocking)
          UsageLog.create({
            apiKeyId: req.apiKey._id,
            endpoint: req.originalUrl,
            method: req.method,
            params: req.query,
            creditsCharged,
            resultCount,
            responseTime,
            statusCode,
            ip: req.ip || req.headers['x-real-ip'],
            userAgent: req.headers['user-agent'],
          }).catch(() => {});
        }
      }

      return originalJson(body);
    };

    next();
  };
}

function _countResults(data) {
  if (!data) return 1;
  if (Array.isArray(data)) return data.length || 1;
  if (data.tweets && Array.isArray(data.tweets)) return data.tweets.length || 1;
  if (data.users && Array.isArray(data.users)) return data.users.length || 1;
  if (data.trends && Array.isArray(data.trends)) return data.trends.length || 1;
  return 1;
}

module.exports = { usageTracker };
