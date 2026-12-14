/**
 * Subscription lifecycle — activates plans, handles upgrades, extra packs.
 * Called by payment monitor when a payment is confirmed.
 */
const config = require('../config');
const TgUser = require('../models/TgUser');
const TgTrackedAccount = require('../models/TgTrackedAccount');
const { getStreamManager } = require('../stream/subscriptions');
const log = require('../utils/logger')('Subscription');

/**
 * Credit a confirmed payment — activate/upgrade plan or add extra accounts.
 */
async function creditPayment(payment) {
  const user = await TgUser.findOne({ telegramId: payment.telegramUserId });
  if (!user) {
    log.error('User not found for payment', { paymentId: payment.paymentId, telegramUserId: payment.telegramUserId });
    return;
  }

  switch (payment.type) {
    case 'subscription':
      await activateSubscription(user, payment.plan);
      break;
    case 'upgrade':
      await activateSubscription(user, payment.plan);
      break;
    case 'extra_pack':
      await addExtraPack(user, payment.extraAccountCount);
      break;
    default:
      log.error('Unknown payment type', { type: payment.type });
  }
}

/**
 * Activate or renew a subscription plan.
 */
async function activateSubscription(user, planKey) {
  const planConfig = config.PLANS[planKey];
  if (!planConfig) {
    log.error('Unknown plan', { plan: planKey });
    return;
  }

  const now = new Date();
  let expiresAt;

  // If user has an active subscription that hasn't expired, extend from that date
  if (user.subscriptionExpiresAt && user.subscriptionExpiresAt > now && user.plan !== 'expired') {
    expiresAt = new Date(user.subscriptionExpiresAt.getTime() + planConfig.duration);
  } else {
    expiresAt = new Date(now.getTime() + planConfig.duration);
  }

  const wasExpired = user.plan === 'expired';

  user.plan = planKey;
  user.subscriptionPlan = planKey;
  user.baseAccountLimit = planConfig.accounts;
  user.totalAccountLimit = planConfig.accounts + (user.extraAccounts || 0);
  user.subscriptionExpiresAt = expiresAt;
  user.lastPaymentAt = now;
  user._expiryWarned = false;
  await user.save();

  log.info('Subscription activated', {
    telegramId: user.telegramId,
    plan: planKey,
    expiresAt,
    totalLimit: user.totalAccountLimit,
  });

  // If reactivating from expired, re-subscribe tracked accounts to stream
  if (wasExpired) {
    await reactivateStreamSubscriptions(user);
  }
}

/**
 * Add extra account pack to user.
 */
async function addExtraPack(user, count) {
  user.extraAccounts = (user.extraAccounts || 0) + count;
  user.totalAccountLimit = (user.baseAccountLimit || 0) + user.extraAccounts;
  await user.save();

  log.info('Extra pack added', {
    telegramId: user.telegramId,
    added: count,
    totalExtra: user.extraAccounts,
    totalLimit: user.totalAccountLimit,
  });
}

/**
 * Re-subscribe all tracked accounts to the stream after reactivation.
 */
async function reactivateStreamSubscriptions(user) {
  try {
    const sm = getStreamManager();
    if (!sm) return;

    const usernames = await TgTrackedAccount.distinct('twitterUsername', {
      telegramUserId: user.telegramId,
      isActive: true,
    });

    const wsSubscribed = sm.bulkUserAdded(user.telegramId, usernames);

    log.info('Stream subscriptions reactivated', {
      telegramId: user.telegramId,
      accounts: usernames.length,
      wsSubscribed,
    });
  } catch (err) {
    log.error('Failed to reactivate stream subscriptions', { error: err.message });
  }
}

module.exports = { creditPayment, activateSubscription, addExtraPack };
