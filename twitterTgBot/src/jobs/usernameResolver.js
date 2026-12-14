/**
 * Daily username verification job.
 * Checks if tracked Twitter usernames have changed and updates records.
 * Runs once per day (24h interval).
 */
const TgTrackedAccount = require('../models/TgTrackedAccount');
const config = require('../config');
const bot = require('../bot/bot');
const log = require('../utils/logger')('UsernameResolver');

let _interval = null;
const CHECK_INTERVAL = 24 * 60 * 60 * 1000; // 24 hours

function start() {
  log.info('Username resolver started', { interval: '24h' });
  // First run after 5 minutes
  setTimeout(checkUsernames, 5 * 60 * 1000);
  _interval = setInterval(checkUsernames, CHECK_INTERVAL);
}

function stop() {
  if (_interval) {
    clearInterval(_interval);
    _interval = null;
  }
}

async function checkUsernames() {
  if (!config.INTERNAL_API_KEY || config.INTERNAL_API_KEY.includes('placeholder')) return;

  try {
    const usernames = await TgTrackedAccount.distinct('twitterUsername', { isActive: true });
    if (usernames.length === 0) return;

    log.info('Checking usernames', { count: usernames.length });

    // Process in batches of 5 concurrent requests with 1s delay between batches
    const BATCH_SIZE = 5;
    for (let i = 0; i < usernames.length; i += BATCH_SIZE) {
      const batch = usernames.slice(i, i + BATCH_SIZE);
      await Promise.allSettled(batch.map(u => checkSingleUsername(u)));
      if (i + BATCH_SIZE < usernames.length) {
        await new Promise(r => setTimeout(r, 1000));
      }
    }
  } catch (err) {
    log.error('Username check error', { error: err.message });
  }
}

async function checkSingleUsername(username) {
  try {
    const url = `${config.API_URL}/user/info?username=${encodeURIComponent(username)}`;
    const res = await fetch(url, {
      headers: { 'X-API-Key': config.INTERNAL_API_KEY },
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) return;
    const body = await res.json();
    if (body.status !== 'success' || !body.data) return;

    const currentUsername = body.data.username?.toLowerCase();
    if (!currentUsername || currentUsername === username) return;

    // Username changed
    log.info('Username change detected', { old: username, new: currentUsername });

    // Bulk update all tracked account records
    await TgTrackedAccount.updateMany(
      { twitterUsername: username },
      { twitterUsername: currentUsername, ...(body.data.name ? { displayName: body.data.name } : {}) }
    );

    // Notify affected users
    const accounts = await TgTrackedAccount.find({ twitterUsername: currentUsername }).select('telegramUserId').lean();
    for (const acc of accounts) {
      try {
        await bot.telegram.sendMessage(
          acc.telegramUserId,
          `🔄 @${username} changed their username to @${currentUsername}\n\nYour tracking has been updated automatically.`
        );
      } catch { /* best effort */ }
    }
  } catch {
    // Skip individual errors
  }
}

module.exports = { start, stop };
