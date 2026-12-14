const TgUser = require('../models/TgUser');
const TgTrackedAccount = require('../models/TgTrackedAccount');
const log = require('../utils/logger')('Stats');

function timeAgo(date) {
  if (!date) return 'never';
  const seconds = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function esc(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function registerStats(bot) {
  bot.action(/^stats$/, async (ctx) => {
    try {
      await ctx.answerCbQuery();
      const user = await TgUser.findOne({ telegramId: ctx.from.id });
      if (!user) return;

      const topAccounts = await TgTrackedAccount.find({
        telegramUserId: user.telegramId,
        alertCount: { $gt: 0 },
      })
        .sort({ alertCount: -1 })
        .limit(5)
        .lean();

      const totalAlerts = user.totalAlertsReceived || 0;
      const totalContracts = user.totalContractsDetected || 0;
      const tracked = user.trackedCount || 0;
      const memberSince = user.createdAt
        ? new Date(user.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
        : '—';

      let text =
        `📊 <b>Your Stats</b>\n\n` +
        `📨 Total alerts: <b>${totalAlerts.toLocaleString()}</b>\n` +
        `💰 Contracts detected: <b>${totalContracts.toLocaleString()}</b>\n` +
        `🐦 Tracking: <b>${tracked}</b> accounts\n` +
        `📅 Member since: ${esc(memberSince)}`;

      if (topAccounts.length > 0) {
        text += `\n\n🔥 <b>Top Accounts:</b>\n`;
        topAccounts.forEach((a, i) => {
          const count = (a.alertCount || 0).toLocaleString();
          const last = timeAgo(a.lastAlertAt);
          text += `${i + 1}. @${esc(a.twitterUsername)} — ${count} alerts (${last})\n`;
        });
      }

      await ctx.editMessageText(text, {
        parse_mode: 'HTML',
        reply_markup: {
          inline_keyboard: [
            [{ text: '🔄 Refresh', callback_data: 'stats' }],
            [{ text: '⬅️ Back', callback_data: 'main_menu' }],
          ],
        },
      });
    } catch (err) {
      log.error('stats error', { error: err.message });
    }
  });
}

module.exports = { registerStats };
