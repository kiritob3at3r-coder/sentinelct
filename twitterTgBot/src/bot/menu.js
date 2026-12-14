const TgUser = require('../models/TgUser');
const config = require('../config');
const log = require('../utils/logger')('Menu');

async function showMainMenu(ctx, user) {
  if (!user) {
    user = await TgUser.findOne({ telegramId: ctx.from.id });
    if (!user) return ctx.reply('Please press /start first.');
  }

  const planInfo = getPlanDisplay(user);
  const alertStatus = user.alertsEnabled ? 'ON' : 'OFF';
  const expiryLine = user.subscriptionExpiresAt
    ? `📅 Expires: ${formatDate(user.subscriptionExpiresAt)}\n`
    : '';

  const text =
    `🛡️ *SentinelCT*\n\n` +
    `📊 Plan: ${planInfo}\n` +
    `👤 Tracking: ${user.trackedCount}/${user.totalAccountLimit}\n` +
    `🔔 Alerts: ${alertStatus}\n` +
    `${expiryLine}`;

  const keyboard = {
    inline_keyboard: [
      [
        { text: '📋 My Accounts', callback_data: 'my_accounts' },
        { text: '🔧 Notifications', callback_data: 'notification_types' },
      ],
      [
        { text: '⚙️ Settings', callback_data: 'settings' },
        { text: '💎 My Plan', callback_data: 'plan' },
      ],
      [
        { text: '📊 Stats', callback_data: 'stats' },
        { text: '❓ Help', callback_data: 'help' },
      ],
      [
        { text: '🌐 Open SentinelCT', web_app: { url: config.TMA_URL } },
      ],
    ],
  };

  try {
    if (ctx.callbackQuery) {
      await ctx.editMessageText(text, { parse_mode: 'Markdown', reply_markup: keyboard });
    } else {
      await ctx.reply(text, { parse_mode: 'Markdown', reply_markup: keyboard });
    }
  } catch (err) {
    // If edit fails (message not modified), ignore
    if (!err.message?.includes('message is not modified')) {
      log.error('showMainMenu error', { error: err.message });
    }
  }
}

function registerMenu(bot) {
  bot.action('main_menu', async (ctx) => {
    try {
      await ctx.answerCbQuery();
      const user = await TgUser.findOne({ telegramId: ctx.from.id });
      if (user) user.state = null;
      if (user) await user.save();
      return showMainMenu(ctx, user);
    } catch (err) {
      log.error('main_menu error', { error: err.message });
    }
  });
}

function getPlanDisplay(user) {
  if (user.plan === 'none') return 'No Plan';
  if (user.plan === 'expired') return 'Expired';
  if (user.plan === 'trial') return 'Trial (10 accounts)';
  const p = config.PLANS[user.plan];
  if (!p) return user.plan;
  const extra = user.extraAccounts > 0 ? ` + ${user.extraAccounts} extra` : '';
  return `${p.label} (${p.accounts}${extra} accounts)`;
}

function formatDate(date) {
  if (!date) return 'N/A';
  return new Date(date).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
  });
}

module.exports = { showMainMenu, registerMenu, getPlanDisplay, formatDate };
