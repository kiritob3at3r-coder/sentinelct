/**
 * Pattern B — Narrative Watch.
 *
 * Watches for newly deployed tokens that match keywords from viral tweets.
 * When Glenn Beck mentions "Asteroid" and Elon replies, someone will deploy
 * a brand new $ASTEROID on Pump.fun within minutes. Pattern A's DexScreener
 * search finds nothing at that point — this module polls every 45s to catch
 * those new deploys.
 */

const { NARRATIVE_WATCH } = require('./config');
const { searchDexRaw } = require('./dexMatcher');
const { scorePatternB } = require('./scorer');
const { formatNarrativeWatch } = require('./formatter');
const { getRedis } = require('../services/redis');
const { getQueue } = require('../alerts/queue');
const TgUser = require('../models/TgUser');
const log = require('../utils/logger')('NP:Watch');

// ── In-memory state ──
// Map<watchId, { keywords, tweetData, triggerTweet, amplifierData, isAmplifier, createdAt, alertedTokens, alertCount, patternAMatches }>
const watches = new Map();
// Global set of token addresses already alerted via ANY watch — prevents duplicate alerts across watches
const globalAlertedTokens = new Set();
let pollTimer = null;
const MAX_ALERTS_PER_WATCH = 1; // Cap alerts per watch to prevent spam

const DEDUP_TTL = 600; // 10 minutes

/**
 * Register a new narrative watch for keywords from a qualifying viral tweet.
 * @param {Object} opts
 * @param {string[]} opts.keywords - Extracted candidate keywords
 * @param {Object} opts.tweetData - Original stream tweet (for fan-out author lookup)
 * @param {Object} opts.triggerTweet - The viral tweet (for display / scoring)
 * @param {Object} [opts.amplifierData] - Amplifier's tweet if applicable
 * @param {boolean} opts.isAmplifier - Whether an amplifier was involved
 * @param {Array} [opts.patternAMatches] - Pattern A scored results for cross-referencing
 */
function registerWatch({ keywords, tweetData, triggerTweet, amplifierData, isAmplifier, patternAMatches }) {
  if (!NARRATIVE_WATCH.ENABLED) return;
  if (!keywords || keywords.length === 0) return;

  const tweetId = tweetData.tweetId || tweetData.tweet_id || tweetData.id;
  if (!tweetId) return;

  const watchId = String(tweetId);

  // Don't re-register same tweet
  if (watches.has(watchId)) return;

  // Evict oldest if at capacity
  if (watches.size >= NARRATIVE_WATCH.MAX_ACTIVE_WATCHES) {
    let oldestId = null;
    let oldestTime = Infinity;
    for (const [id, w] of watches) {
      if (w.createdAt < oldestTime) {
        oldestTime = w.createdAt;
        oldestId = id;
      }
    }
    if (oldestId) {
      watches.delete(oldestId);
      log.info('Evicted oldest watch', { watchId: oldestId });
    }
  }

  watches.set(watchId, {
    keywords: keywords.slice(0, NARRATIVE_WATCH.MAX_KEYWORDS_PER_WATCH),
    tweetData,
    triggerTweet,
    amplifierData: amplifierData || null,
    isAmplifier: !!isAmplifier,
    createdAt: Date.now(),
    alertedTokens: new Set(),
    alertCount: 0,
    patternAMatches: patternAMatches || [],
  });

  log.info('Registered narrative watch', {
    watchId,
    keywords: keywords.slice(0, NARRATIVE_WATCH.MAX_KEYWORDS_PER_WATCH),
    author: (tweetData.authorUsername || tweetData.author_username || '').toLowerCase(),
  });

  // Start polling if not already running
  if (!pollTimer) {
    pollTimer = setInterval(() => {
      checkWatches().catch(err => {
        log.error('Watch poll cycle failed', { error: err.message });
      });
    }, NARRATIVE_WATCH.POLL_INTERVAL_MS);
    log.info('Watch polling started', { intervalMs: NARRATIVE_WATCH.POLL_INTERVAL_MS });
  }
}

/**
 * Main poll function — checks all active watches for new token deploys.
 */
async function checkWatches() {
  if (watches.size === 0) return;

  const now = Date.now();
  const targetChains = new Set(NARRATIVE_WATCH.TARGET_CHAINS);

  // Clean up expired watches (and their tokens from global set)
  for (const [id, watch] of watches) {
    if (now - watch.createdAt > NARRATIVE_WATCH.TTL_MS) {
      for (const addr of watch.alertedTokens) globalAlertedTokens.delete(addr);
      watches.delete(id);
      log.info('Watch expired', { watchId: id, age: `${Math.floor((now - watch.createdAt) / 60000)}m` });
    }
  }

  // Stop polling if no watches left
  if (watches.size === 0) {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
      log.info('Watch polling stopped (no active watches)');
    }
    return;
  }

  log.debug('Checking watches', { activeWatches: watches.size });

  for (const [watchId, watch] of watches) {
    for (const keyword of watch.keywords) {
      const rawResults = await searchDexRaw(keyword);

      for (const token of rawResults) {
        // Only target chains (primarily Solana for Pump.fun)
        if (!targetChains.has(token.chain)) continue;

        // Must have pairCreatedAt and be AFTER the watch was registered
        if (!token.pairCreatedAt) continue;
        const deployedAt = new Date(token.pairCreatedAt).getTime();
        if (isNaN(deployedAt)) continue;
        if (deployedAt <= watch.createdAt) continue;

        // Must be within the watch window
        if (deployedAt - watch.createdAt > NARRATIVE_WATCH.NEW_TOKEN_MAX_AGE_MS) continue;

        // Market cap check
        const mcap = token.marketCap || 0;
        if (mcap > NARRATIVE_WATCH.NEW_TOKEN_MAX_MCAP) continue;
        if (mcap > 0 && mcap < 25000) continue; // skip dead tokens

        // Volume check — skip dormant tokens
        const vol = token.volume24h || 0;
        if (vol < 10000) continue;

        // Already alerted this token for this watch?
        if (watch.alertedTokens.has(token.address)) continue;

        // Global dedup — another watch already sent an alert for this token address
        if (globalAlertedTokens.has(token.address)) continue;

        // Per-watch cap — don't spam with multiple tokens per tweet
        if (watch.alertCount >= MAX_ALERTS_PER_WATCH) continue;

        // Score
        const scoring = scorePatternB({
          tweet: watch.triggerTweet,
          token,
          isAmplifier: watch.isAmplifier,
          keyword,
          watchCreatedAt: watch.createdAt,
        });

        // Skip LOW
        if (scoring.level === 'LOW') continue;

        log.info('Narrative watch match found', {
          watchId,
          keyword,
          symbol: token.symbol,
          chain: token.chain,
          address: token.address,
          score: scoring.score,
          level: scoring.level,
          deployAge: `${Math.floor((deployedAt - watch.createdAt) / 60000)}m`,
        });

        // Mark as alerted (local + global)
        watch.alertedTokens.add(token.address);
        globalAlertedTokens.add(token.address);
        watch.alertCount++;

        // Fan out
        await fanOutWatchAlert(watch, token, scoring).catch(err => {
          log.error('Watch alert fan-out failed', { watchId, error: err.message });
        });
      }

      // 200ms delay between keyword searches
      await sleep(200);
    }
  }
}

/**
 * Fan out a Pattern B alert to ALL users with notify_narrativePumps enabled.
 * Same global fan-out as Pattern A — narrative signals are system-wide.
 */
async function fanOutWatchAlert(watch, token, scoring) {
  const tweetData = watch.tweetData;
  const author = (tweetData.authorUsername || tweetData.author_username || '').toLowerCase();
  const tweetId = tweetData.tweetId || tweetData.tweet_id || tweetData.id;

  // Query only PAID subscribers (no trial, no expired, no none)
  const users = await TgUser.find({
    alertsEnabled: true,
    notify_narrativePumps: { $ne: false },
    plan: { $in: ['starter', 'hunter', 'alpha', 'whale'] },
  }).lean();

  if (users.length === 0) return;

  const queue = getQueue();
  const redis = getRedis();
  let sent = 0;

  for (const user of users) {
    // Subscription expiry check
    if (user.subscriptionExpiresAt && user.subscriptionExpiresAt < new Date()) continue;

    const tgId = user.telegramId;

    // Dedup: npw prefix to separate from Pattern A
    if (redis) {
      const dedupKey = `tgbot:dedup:npw:${tweetId}:${token.address}:${tgId}`;
      const set = await redis.set(dedupKey, '1', 'EX', DEDUP_TTL, 'NX');
      if (set === null) continue;
    }

    const { text, opts } = formatNarrativeWatch({
      trigger: watch.triggerTweet,
      amplifier: watch.amplifierData,
      token,
      scoring,
      watchCreatedAt: watch.createdAt,
      patternAMatches: watch.patternAMatches,
    });

    queue.enqueue(user, text, opts, 15);
    sent++;

    TgUser.updateOne(
      { telegramId: tgId },
      { $inc: { totalAlertsReceived: 1 } }
    ).catch(() => {});
  }

  if (sent > 0) {
    log.info('Narrative watch alert sent', {
      author,
      tweetId,
      symbol: token.symbol,
      chain: token.chain,
      score: scoring.score,
      sentTo: sent,
    });
  }
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Get current watch stats (for debugging).
 */
function getWatchStats() {
  const stats = [];
  for (const [id, w] of watches) {
    stats.push({
      watchId: id,
      keywords: w.keywords,
      age: `${Math.floor((Date.now() - w.createdAt) / 60000)}m`,
      alertedTokens: w.alertedTokens.size,
    });
  }
  return { activeWatches: watches.size, polling: !!pollTimer, watches: stats };
}

module.exports = { registerWatch, checkWatches, getWatchStats };
