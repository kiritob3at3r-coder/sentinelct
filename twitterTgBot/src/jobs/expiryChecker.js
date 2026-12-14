/**
 * Subscription expiry checker — runs every minute.
 *
 * - Trial: warns 2 hours before expiry (once)
 * - Paid plans: warns 3 days before expiry (once)
 * - On expiry: sets plan to "expired", unsubscribes stream, notifies user
 */
const TgUser = require('../models/TgUser');
const TgTrackedAccount = require('../models/TgTrackedAccount');
const { getStreamManager } = require('../stream/subscriptions');
const bot = require('../bot/bot');
const log = require('../utils/logger')('ExpiryChecker');

let _interval = null;
const CHECK_INTERVAL = 60 * 1000; // 1 minute

function start() {
  log.info('Expiry checker started');
  _interval = setInterval(check, CHECK_INTERVAL);
}

function stop() {
  if (_interval) {
    clearInterval(_interval);
    _interval = null;
  }
}

async function check() {
  try {
    await checkExpiring();
    await checkExpired();
  } catch (err) {
    log.error('Expiry check error', { error: err.message });
  }
}

async function checkExpiring() {
  const now = new Date();

  // Find users with active plans that have an expiry date set and haven't been warned yet
  const users = await TgUser.find({
    plan: { $nin: ['none', 'expired'] },
    subscriptionExpiresAt: { $gt: now },
    expiryWarnedAt: null,
  }).limit(20);

  for (const user of users) {
    try {
      const msUntilExpiry = user.subscriptionExpiresAt - now;
      const hoursLeft = msUntilExpiry / (60 * 60 * 1000);

      // Trial: warn 2 hours before expiry
      // Paid plans: warn 3 days (72 hours) before expiry
      const warningThreshold = user.plan === 'trial' ? 2 : 72; // hours

      if (hoursLeft > warningThreshold) continue; // not yet time to warn

      let timeText;
      if (hoursLeft < 1) {
        const minsLeft = Math.ceil(msUntilExpiry / (60 * 1000));
        timeText = `${minsLeft} minute${minsLeft > 1 ? 's' : ''}`;
      } else if (hoursLeft < 24) {
        const h = Math.ceil(hoursLeft);
        timeText = `${h} hour${h > 1 ? 's' : ''}`;
      } else {
        const days = Math.ceil(hoursLeft / 24);
        timeText = `${days} day${days > 1 ? 's' : ''}`;
      }

      const label = user.plan === 'trial' ? 'trial' : 'subscription';

      await bot.telegram.sendMessage(
        user.targetChatId || user.telegramId,
        `⏰ Your ${label} expires in ${timeText}. Renew to keep alerts active.`,
        {
          reply_markup: {
            inline_keyboard: [
              [{ text: '💳 Renew Now', callback_data: 'plan' }],
            ],
          },
        }
      );

      user.expiryWarnedAt = now;
      await user.save();
      log.info('Sent expiry warning', { telegramId: user.telegramId, hoursLeft: Math.round(hoursLeft) });
    } catch (err) {
      log.warn('Failed to send expiry warning', { telegramId: user.telegramId, error: err.message });
    }
  }
}

async function checkExpired() {
  const now = new Date();

  // Find expired subscriptions that haven't been marked
  const users = await TgUser.find({
    plan: { $nin: ['none', 'expired'] },
    subscriptionExpiresAt: { $lte: now },
  }).limit(10);

  for (const user of users) {
    try {
      const trackedCount = user.trackedCount || 0;
      user.plan = 'expired';
      user.expiryWarnedAt = null; // reset for future subscriptions
      await user.save();

      // Unsubscribe all from stream (batched)
      const sm = getStreamManager();
      if (sm) {
        const usernames = await TgTrackedAccount.distinct('twitterUsername', { telegramUserId: user.telegramId });
        const unsubbed = sm.bulkUserRemoved(user.telegramId, usernames);
        log.info('Bulk unsubscribed on expiry', { telegramId: user.telegramId, total: usernames.length, wsUnsubscribed: unsubbed });
      }

      log.info('Subscription expired', { telegramId: user.telegramId });

      await bot.telegram.sendMessage(
        user.targetChatId || user.telegramId,
        `⚠️ Subscription expired. Your ${trackedCount} account${trackedCount !== 1 ? 's are' : ' is'} saved. Subscribe to reactivate.`,
        {
          reply_markup: {
            inline_keyboard: [
              [{ text: '💳 Subscribe', callback_data: 'plan' }],
            ],
          },
        }
      );
    } catch (err) {
      log.warn('Failed to process expiry', { telegramId: user.telegramId, error: err.message });
    }
  }
}

module.exports = { start, stop };
