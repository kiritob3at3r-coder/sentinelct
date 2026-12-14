const TgUser = require('../models/TgUser');
const TgTrackedAccount = require('../models/TgTrackedAccount');
const { getStreamManager } = require('../stream/subscriptions');
const { getQueue } = require('./queue');
const {
  formatTweetAlert,
  formatDeletedAlert,
  formatProfileChange,
  formatSuspension,
  formatPinChange,
} = require('./formatter');
const { detectContracts, hasCryptoKeywords } = require('../services/contractDetector');
const { lookupDexScreener } = require('../services/dexLookup');
const { ocrImage } = require('../services/ocrService');
const { narrativePumpCheck } = require('../narrativePump');
const { getRedis } = require('../services/redis');
const log = require('../utils/logger')('Dispatcher');

const DEDUP_TTL = 300; // 5 min dedup window

/**
 * Check if this (tweetId, userId) combo was already sent.
 * Returns true if duplicate (should skip), false if new.
 */
async function isDuplicate(tweetId, userId, suffix = '') {
  if (!tweetId) return false;
  const redis = getRedis();
  if (!redis) return false;
  const key = `tgbot:dedup:${tweetId}:${userId}${suffix}`;
  const set = await redis.set(key, '1', 'EX', DEDUP_TTL, 'NX');
  return set === null; // null means key already existed
}

/**
 * Alert dispatcher — receives events from stream and Redis,
 * fans out to all subscribed users with filtering.
 */

async function handleTweet(tweetData) {
  const author = (tweetData.authorUsername || tweetData.author_username || '').toLowerCase();
  if (!author) return;

  const sm = getStreamManager();
  if (!sm) return;

  const subscribers = sm.getSubscribers(author);
  if (subscribers.size === 0) return;

  const telegramIds = [...subscribers];

  // Batch load users and tracked accounts
  const [users, accounts] = await Promise.all([
    TgUser.find({ telegramId: { $in: telegramIds } }),
    TgTrackedAccount.find({ telegramUserId: { $in: telegramIds }, twitterUsername: author }),
  ]);

  // ── Local contract detection (skip if API already enriched) ──
  if (!tweetData.crypto?.contracts?.length) {
    const tweetText = tweetData.content || tweetData.text || '';
    const rawContracts = detectContracts(tweetText, tweetData.urls || []);

    if (rawContracts.length > 0) {
      const enriched = await Promise.all(
        rawContracts.slice(0, 3).map(async (c) => {
          const dex = await lookupDexScreener(c.address);
          if (dex) {
            return {
              ...c,
              symbol: dex.symbol,
              tokenSymbol: dex.symbol,
              priceUsd: dex.priceUsd,
              marketCap: dex.marketCap,
              liquidity: dex.liquidity,
              chain: dex.chain || c.chain,
            };
          }
          return c;
        })
      );
      tweetData.crypto = { contracts: enriched, hasContract: true };
    } else {
      tweetData.crypto = tweetData.crypto || { contracts: [], hasContract: false };
    }
  }

  const userMap = new Map(users.map(u => [u.telegramId, u]));
  const accountMap = new Map(accounts.map(a => [a.telegramUserId, a]));

  const queue = getQueue();

  const tweetId = tweetData.tweetId || tweetData.tweet_id || tweetData.id;

  for (const tgId of telegramIds) {
    const user = userMap.get(tgId);
    const trackedAccount = accountMap.get(tgId);
    if (!user || !trackedAccount) continue;

    if (!shouldAlert(user, trackedAccount, tweetData, 'tweet')) continue;

    // Dedup: skip if we already sent this tweet to this user
    if (await isDuplicate(tweetId, tgId)) continue;

    const { text, opts, media } = formatTweetAlert(tweetData, user, trackedAccount);
    const isContract = tweetData.crypto?.hasContract || false;
    queue.enqueue(user, text, { ...opts, media }, isContract ? 10 : 0);

    // Update stats
    TgTrackedAccount.updateOne(
      { _id: trackedAccount._id },
      { $inc: { alertCount: 1 }, lastAlertAt: new Date() }
    ).catch(() => {});
    TgUser.updateOne(
      { telegramId: tgId },
      { $inc: { totalAlertsReceived: 1, ...(isContract ? { totalContractsDetected: 1 } : {}) } }
    ).catch(() => {});
  }

  // ── Async OCR follow-up ──
  const hasPhotos = Array.isArray(tweetData.media) && tweetData.media.some(m => m.type === 'photo');
  const textContracts = (tweetData.crypto?.contracts || []).filter(c => c.source !== 'ocr' && c.source !== 'image_ocr');
  const anyOcrEnabled = users.some(u => u.ocrEnabled !== false);
  const tweetText = tweetData.content || tweetData.text || '';

  if (hasPhotos && textContracts.length === 0 && anyOcrEnabled && hasCryptoKeywords(tweetText)) {
    processOcrFollowUp(tweetData, userMap, accountMap).catch(err => {
      log.error('OCR follow-up failed', { author, error: err.message });
    });
  }

  // ── Async narrative pump follow-up ──
  narrativePumpCheck(tweetData).catch(err => {
    log.error('Narrative pump check failed', { author, error: err.message });
  });
}

/**
 * Async OCR follow-up: download image, run OCR, detect contracts,
 * send enriched alert to ocrEnabled users only.
 */
async function processOcrFollowUp(tweetData, userMap, accountMap) {
  const photoMedia = tweetData.media.find(m => m.type === 'photo');
  if (!photoMedia?.url) return;

  const ocrText = await ocrImage(photoMedia.url);
  if (!ocrText) return;

  const ocrContracts = detectContracts(ocrText, null);
  if (ocrContracts.length === 0) return;

  const enriched = await Promise.all(
    ocrContracts.slice(0, 3).map(async (c) => {
      const dex = await lookupDexScreener(c.address);
      return {
        ...c,
        source: 'ocr',
        symbol: dex?.symbol || null,
        tokenSymbol: dex?.symbol || null,
        priceUsd: dex?.priceUsd || null,
        marketCap: dex?.marketCap || null,
        liquidity: dex?.liquidity || null,
        chain: dex?.chain || c.chain,
      };
    })
  );

  const ocrTweetData = {
    ...tweetData,
    crypto: { contracts: enriched, hasContract: true },
  };

  const queue = getQueue();

  const ocrTweetId = tweetData.tweetId || tweetData.tweet_id || tweetData.id;

  for (const [tgId, user] of userMap) {
    if (user.ocrEnabled === false) continue;
    const trackedAccount = accountMap.get(tgId);
    if (!trackedAccount) continue;
    if (!shouldAlert(user, trackedAccount, ocrTweetData, 'tweet')) continue;

    // Dedup OCR follow-ups separately
    if (await isDuplicate(ocrTweetId, tgId, ':ocr')) continue;

    const { text, opts, media } = formatTweetAlert(ocrTweetData, user, trackedAccount);
    queue.enqueue(user, text, { ...opts, media }, 10);

    TgUser.updateOne(
      { telegramId: tgId },
      { $inc: { totalAlertsReceived: 1, totalContractsDetected: 1 } }
    ).catch(() => {});
  }

  log.info('OCR follow-up sent', {
    author: tweetData.authorUsername || tweetData.author_username,
    contracts: enriched.length,
  });
}

async function handleDeleted(data) {
  const author = (data.authorUsername || data.author_username || '').toLowerCase();
  if (!author) return;

  const sm = getStreamManager();
  if (!sm) return;

  const subscribers = sm.getSubscribers(author);
  if (subscribers.size === 0) return;

  await fanOutEvent([...subscribers], author, data, 'tweet_deleted', formatDeletedAlert);
}

async function handleProfileChange(data) {
  const username = (data.username || '').toLowerCase();
  if (!username) return;

  const sm = getStreamManager();
  if (!sm) return;

  const subscribers = sm.getSubscribers(username);
  if (subscribers.size === 0) return;

  await fanOutEvent([...subscribers], username, data, 'profile_changed', formatProfileChange);
}

async function handleSuspension(data) {
  const username = (data.username || '').toLowerCase();
  if (!username) return;

  const sm = getStreamManager();
  if (!sm) return;

  const subscribers = sm.getSubscribers(username);
  if (subscribers.size === 0) return;

  const eventType = data.type === 'deactivated' ? 'account_deactivated' : 'account_suspended';
  await fanOutEvent([...subscribers], username, data, eventType, formatSuspension);
}

async function handlePinChange(data) {
  const username = (data.username || '').toLowerCase();
  if (!username) return;

  const sm = getStreamManager();
  if (!sm) return;

  const subscribers = sm.getSubscribers(username);
  if (subscribers.size === 0) return;

  await fanOutEvent([...subscribers], username, data, 'pin_changed', formatPinChange);
}

// ── Internal ────────────────────────────────────────────────────

async function fanOutEvent(telegramIds, username, data, eventType, formatter) {
  const [users, accounts] = await Promise.all([
    TgUser.find({ telegramId: { $in: telegramIds } }),
    TgTrackedAccount.find({ telegramUserId: { $in: telegramIds }, twitterUsername: username }),
  ]);

  const userMap = new Map(users.map(u => [u.telegramId, u]));
  const accountMap = new Map(accounts.map(a => [a.telegramUserId, a]));
  const queue = getQueue();

  const eventId = data.tweetId || data.tweet_id || data.id || `${eventType}:${username}:${Date.now()}`;

  for (const tgId of telegramIds) {
    const user = userMap.get(tgId);
    const trackedAccount = accountMap.get(tgId);
    if (!user || !trackedAccount) continue;

    if (!shouldAlert(user, trackedAccount, data, eventType)) continue;

    if (await isDuplicate(eventId, tgId)) continue;

    const { text, opts } = formatter(data);
    queue.enqueue(user, text, opts, 0);

    TgUser.updateOne({ telegramId: tgId }, { $inc: { totalAlertsReceived: 1 } }).catch(() => {});
  }
}

/**
 * Determine if a user should receive an alert based on their toggles.
 */
function shouldAlert(user, trackedAccount, tweetData, eventType) {
  if (!user.alertsEnabled) return false;
  if (user.plan === 'expired' || user.plan === 'none') return false;

  // Check subscription expiry
  if (user.plan === 'trial' && user.trialExpiresAt && user.trialExpiresAt < new Date()) return false;
  if (user.subscriptionExpiresAt && user.subscriptionExpiresAt < new Date()) return false;

  if (!trackedAccount.isActive) return false;

  function getToggle(type) {
    const perAccount = trackedAccount[`notify_${type}`];
    if (perAccount !== null && perAccount !== undefined) return perAccount;
    return user[`notify_${type}`];
  }

  if (eventType === 'tweet_deleted') return getToggle('deleted');
  if (eventType === 'profile_changed') return getToggle('profileChanges');
  if (eventType === 'account_suspended' || eventType === 'account_deactivated') return getToggle('suspensions');
  if (eventType === 'pin_changed') return getToggle('pinChanges');

  // Tweet type filtering
  if (tweetData.retweetedTweetId || tweetData.type === 'retweet') {
    if (!getToggle('retweets')) return false;
  } else if (tweetData.quotedTweetId || tweetData.type === 'quote') {
    if (!getToggle('quotes')) return false;
  } else if (tweetData.inReplyToTweetId || tweetData.type === 'reply') {
    if (!getToggle('replies')) return false;
  } else {
    if (!getToggle('tweets')) return false;
  }

  // Media filtering
  const media = tweetData.media || [];
  if (media.length > 0) {
    const hasPhoto = media.some(m => m.type === 'photo');
    const hasVideo = media.some(m => m.type === 'video' || m.type === 'gif');
    if (hasPhoto && !hasVideo && !getToggle('photos')) return false;
    if (hasVideo && !hasPhoto && !getToggle('videos')) return false;
  }

  return true;
}

module.exports = {
  handleTweet,
  handleDeleted,
  handleProfileChange,
  handleSuspension,
  handlePinChange,
};
