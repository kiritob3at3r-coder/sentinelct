const { v4: uuidv4 } = require('uuid');
const Redis = require('ioredis');
const ScrapeRequest = require('../db/models/ScrapeRequest');
const config = require('../config');
const log = require('../utils/logger');
const {
  getStaleCachedUser, getStaleCachedUserById,
  getStaleCachedTweet, getStaleRecentTweets,
} = require('./cacheService');

/**
 * Write a scrape request to MongoDB and wait for the Python scraper to fulfill it.
 */
async function requestScrape(type, params, redisClient) {
  const requestId = uuidv4();

  // Write request to MongoDB
  await ScrapeRequest.create({
    requestId,
    type,
    params,
    status: 'pending',
    expiresAt: new Date(Date.now() + 300000), // 5 min TTL
  });

  // Wait for completion via Redis pub/sub + polling
  const result = await waitForResult(requestId, redisClient);
  return result;
}

/**
 * Flood-protected scrape wrapper.
 * Enforces per-key concurrent limits, global queue limits,
 * and falls back to stale cache when the system is busy.
 *
 * Returns { result, stale, cacheAge } — caller checks stale flag for X-Cache headers.
 */
async function scrapeWithFloodProtection(req, type, params) {
  const redis = req.app.locals.redis;
  const apiKey = req.apiKey;
  if (!redis || !apiKey) {
    // No Redis or no API key — run without protection
    const result = await requestScrape(type, params, redis);
    return { result, stale: false };
  }

  const plan = apiKey.plan || 'free';
  const keyId = apiKey._id.toString();
  const { getRateTier } = require('../config');
  const { concurrent: concurrentLimit } = getRateTier(apiKey.totalSpent || 0);
  const priority = config.PLAN_PRIORITY[plan] || config.PLAN_PRIORITY.free;
  const concurrentKey = `${config.REDIS_PREFIX}scrape_pending:${keyId}`;
  const globalKey = `${config.REDIS_PREFIX}scrape_queue_size`;

  let acquiredConcurrent = false;
  let acquiredGlobal = false;

  try {
    // ── Phase 1: Per-key concurrent limit ──────────────────────────
    const currentConcurrent = await redis.incr(concurrentKey);
    acquiredConcurrent = true;
    // Set TTL on first use (safety net — auto-expire if DECR is missed)
    if (currentConcurrent === 1) await redis.expire(concurrentKey, 60);

    if (currentConcurrent > concurrentLimit) {
      // Over per-key limit — try stale cache
      const stale = await _getStaleFallback(type, params);
      if (stale) {
        log.info(`[Flood] Stale cache fallback for ${type} (key ${keyId.slice(0, 8)}, concurrent: ${currentConcurrent}/${concurrentLimit})`);
        return { result: stale.data, stale: true, cacheAge: stale.cacheAge };
      }
      // No cache — reject
      return { blocked: true, reason: 'CONCURRENT_LIMIT', concurrent: currentConcurrent, limit: concurrentLimit };
    }

    // ── Phase 2: Global queue limit ────────────────────────────────
    const globalCount = await redis.incr(globalKey);
    acquiredGlobal = true;
    if (globalCount === 1) await redis.expire(globalKey, 60);

    if (globalCount > config.GLOBAL_SCRAPE_LIMIT) {
      // Over global limit — priority check
      // Higher-priority plans can still proceed if they're within their own concurrent limit
      if (priority < 3) {
        // Free/starter must wait — try stale cache
        const stale = await _getStaleFallback(type, params);
        if (stale) {
          log.info(`[Flood] Global queue full, stale fallback for ${type} (plan: ${plan}, global: ${globalCount}/${config.GLOBAL_SCRAPE_LIMIT})`);
          return { result: stale.data, stale: true, cacheAge: stale.cacheAge };
        }
        return { blocked: true, reason: 'GLOBAL_QUEUE_FULL', globalCount, limit: config.GLOBAL_SCRAPE_LIMIT };
      }
      // Pro/enterprise can proceed (priority >= 3)
      log.info(`[Flood] Global queue exceeded but allowing ${plan} (priority ${priority})`);
    }

    // ── Execute scrape ─────────────────────────────────────────────
    const result = await requestScrape(type, params, redis);
    return { result, stale: false };

  } catch (err) {
    // Scrape failed — try stale cache before surfacing error
    const stale = await _getStaleFallback(type, params);
    if (stale) {
      log.warn(`[Flood] Scrape error, stale fallback for ${type}: ${err.message}`);
      return { result: stale.data, stale: true, cacheAge: stale.cacheAge };
    }
    throw err;
  } finally {
    // Always decrement counters
    if (acquiredConcurrent) {
      redis.decr(concurrentKey).catch(() => {});
    }
    if (acquiredGlobal) {
      redis.decr(globalKey).catch(() => {});
    }
  }
}

/**
 * Look up stale cached data based on scrape type + params.
 */
async function _getStaleFallback(type, params) {
  try {
    switch (type) {
      case 'user_info':
        if (params.username) return await getStaleCachedUser(params.username);
        if (params.userId) return await getStaleCachedUserById(params.userId);
        return null;
      case 'tweet_detail':
        if (params.tweetId) return await getStaleCachedTweet(params.tweetId);
        return null;
      case 'user_tweets':
        if (params.username) return await getStaleRecentTweets(params.username, params.limit || 20);
        return null;
      default:
        return null;
    }
  } catch {
    return null;
  }
}

async function waitForResult(requestId, redisClient) {
  const timeout = config.SCRAPE_TIMEOUT;
  const channel = `${config.REDIS_PREFIX}scrape_complete:${requestId}`;

  return new Promise((resolve, reject) => {
    let subscriber = null;
    let pollInterval = null;
    let settled = false;

    const cleanup = () => {
      if (settled) return;
      settled = true;
      if (pollInterval) clearInterval(pollInterval);
      if (subscriber) {
        try { subscriber.unsubscribe(channel); } catch {}
        try { subscriber.disconnect(); } catch {}
        subscriber = null;
      }
    };

    const timer = setTimeout(async () => {
      cleanup();
      // Check one more time (race condition)
      try {
        const doc = await ScrapeRequest.findOne({ requestId });
        if (doc && doc.status === 'completed') {
          return resolve(doc.result);
        }
      } catch {}
      reject(new Error('Request timed out'));
    }, timeout);

    // Create a dedicated subscriber (ioredis auto-connects)
    const redisUrl = config.REDIS_URL || 'redis://localhost:6379';
    subscriber = new Redis(redisUrl, {
      maxRetriesPerRequest: null,
      retryStrategy(times) {
        if (times > 3) return null;
        return Math.min(times * 200, 2000);
      },
    });

    subscriber.subscribe(channel, (err) => {
      if (err) return; // Fall back to polling
    });

    subscriber.on('message', async (ch, message) => {
      if (ch !== channel || settled) return;
      clearTimeout(timer);
      cleanup();

      try {
        const doc = await ScrapeRequest.findOne({ requestId });
        if (!doc) return reject(new Error('Request failed'));
        if (doc.status === 'completed') return resolve(doc.result);
        if (doc.status === 'failed') return reject(new Error('Request failed'));
        reject(new Error('Request failed'));
      } catch (e) {
        reject(e);
      }
    });

    // Poll as fallback
    pollInterval = setInterval(async () => {
      if (settled) return;
      try {
        const doc = await ScrapeRequest.findOne({ requestId });
        if (doc && (doc.status === 'completed' || doc.status === 'failed')) {
          clearTimeout(timer);
          cleanup();
          if (doc.status === 'completed') {
            resolve(doc.result);
          } else {
            reject(new Error('Request failed'));
          }
        }
      } catch {}
    }, 500);
  });
}

module.exports = { requestScrape, scrapeWithFloodProtection };
