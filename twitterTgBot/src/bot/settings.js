const TgUser = require('../models/TgUser');
const { registerStateHandler } = require('./messageHandler');
const log = require('../utils/logger')('Settings');

const TOGGLE_TYPES = [
  { key: 'tweets',          label: 'tweets',          row: 0 },
  { key: 'quotes',          label: 'quotes',          row: 0 },
  { key: 'retweets',        label: 'retweets',        row: 1 },
  { key: 'replies',         label: 'replies',         row: 1 },
  { key: 'photos',          label: 'photos',          row: 2 },
  { key: 'videos',          label: 'videos',          row: 2 },
  { key: 'contracts',       label: 'contracts',       row: 3 },
  { key: 'deleted',         label: 'deleted tweets',  row: 4 },
  { key: 'profileChanges',  label: 'profile changes', row: 4 },
  { key: 'suspensions',     label: 'suspensions',     row: 5 },
  { key: 'pinChanges',      label: 'pin changes',     row: 5 },
  { key: 'narrativePumps',  label: 'narrative pumps', row: 6 },
];

function registerSettings(bot) {
  // ── Settings Main ─────────────────────────────────────────────
  bot.action('settings', async (ctx) => {
    try {
      await ctx.answerCbQuery();
      const user = await TgUser.findOne({ telegramId: ctx.from.id });
      if (!user) return;

      const alertStatus = user.alertsEnabled ? 'ON' : 'OFF';
      const destLabel = { dm: 'DM', custom_bot: user.customBotUsername || 'Custom Bot', group: 'Group/Channel' };
      const ocrStatus = user.ocrEnabled ? 'Enabled' : 'Disabled';

      const text =
        `⚙️ *Settings*\n\n` +
        `🔔 Alerts: ${alertStatus}\n` +
        `📍 Send to: ${destLabel[user.alertDestination] || 'DM'}\n` +
        `🖼️ OCR: ${ocrStatus}`;

      await ctx.editMessageText(text, {
        parse_mode: 'Markdown',
        reply_markup: {
          inline_keyboard: [
            [{ text: `🔔 Toggle Alerts (${alertStatus})`, callback_data: 'toggle_alerts' }],
            [{ text: '📍 Alert Destination', callback_data: 'alert_destination' }],
            [{ text: `🖼️ Toggle OCR (${ocrStatus})`, callback_data: 'toggle_ocr' }],
            [{ text: '📋 Preset Defaults', callback_data: 'preset_defaults' }],
            [{ text: '🤖 Connect My Bot', callback_data: 'connect_bot' }],
            [{ text: '⬅️ Back', callback_data: 'main_menu' }],
          ],
        },
      });
    } catch (err) {
      log.error('settings error', { error: err.message });
    }
  });

  // ── Toggle Alerts ─────────────────────────────────────────────
  bot.action('toggle_alerts', async (ctx) => {
    try {
      await ctx.answerCbQuery();
      const user = await TgUser.findOne({ telegramId: ctx.from.id });
      if (!user) return;
      user.alertsEnabled = !user.alertsEnabled;
      await user.save();
      // Refresh settings
      return bot.handleUpdate({ callback_query: { ...ctx.callbackQuery, data: 'settings' } });
    } catch (err) {
      log.error('toggle_alerts error', { error: err.message });
    }
  });

  // ── Toggle OCR ────────────────────────────────────────────────
  bot.action('toggle_ocr', async (ctx) => {
    try {
      await ctx.answerCbQuery();
      const user = await TgUser.findOne({ telegramId: ctx.from.id });
      if (!user) return;
      user.ocrEnabled = !user.ocrEnabled;
      await user.save();
      return bot.handleUpdate({ callback_query: { ...ctx.callbackQuery, data: 'settings' } });
    } catch (err) {
      log.error('toggle_ocr error', { error: err.message });
    }
  });

  // ── Notification Types Grid ───────────────────────────────────
  bot.action('notification_types', async (ctx) => {
    try {
      await ctx.answerCbQuery();
      const user = await TgUser.findOne({ telegramId: ctx.from.id });
      if (!user) return;
      await showNotificationGrid(ctx, user, 'global');
    } catch (err) {
      log.error('notification_types error', { error: err.message });
    }
  });

  // Toggle a notification type
  bot.action(/^toggle_notify:(\w+)$/, async (ctx) => {
    try {
      await ctx.answerCbQuery();
      const key = ctx.match[1];
      const user = await TgUser.findOne({ telegramId: ctx.from.id });
      if (!user) return;

      const field = `notify_${key}`;
      user[field] = !user[field];
      await user.save();

      await showNotificationGrid(ctx, user, 'global');
    } catch (err) {
      log.error('toggle_notify error', { error: err.message });
    }
  });

  // ── Preset Defaults ───────────────────────────────────────────
  bot.action('preset_defaults', async (ctx) => {
    try {
      await ctx.answerCbQuery();
      const user = await TgUser.findOne({ telegramId: ctx.from.id });
      if (!user) return;
      await showNotificationGrid(ctx, user, 'preset');
    } catch (err) {
      log.error('preset_defaults error', { error: err.message });
    }
  });

  bot.action(/^toggle_preset:(\w+)$/, async (ctx) => {
    try {
      await ctx.answerCbQuery();
      const key = ctx.match[1];
      const user = await TgUser.findOne({ telegramId: ctx.from.id });
      if (!user) return;

      const field = `preset_${key}`;
      user[field] = !user[field];
      // Also sync global toggle
      user[`notify_${key}`] = user[field];
      await user.save();

      await showNotificationGrid(ctx, user, 'preset');
    } catch (err) {
      log.error('toggle_preset error', { error: err.message });
    }
  });

  // ── Alert Destination ─────────────────────────────────────────
  bot.action('alert_destination', async (ctx) => {
    try {
      await ctx.answerCbQuery();
      const user = await TgUser.findOne({ telegramId: ctx.from.id });
      if (!user) return;

      const current = user.alertDestination;
      const mark = (val) => val === current ? ' ← current' : '';

      await ctx.editMessageText(
        '📍 *Where should alerts go?*',
        {
          parse_mode: 'Markdown',
          reply_markup: {
            inline_keyboard: [
              [{ text: `💬 DM (this chat)${mark('dm')}`, callback_data: 'set_dest:dm' }],
              [{ text: `🤖 My Own Bot${mark('custom_bot')}`, callback_data: 'connect_bot' }],
              [{ text: `👥 Group / Channel${mark('group')}`, callback_data: 'set_dest_group' }],
              [{ text: '⬅️ Back', callback_data: 'settings' }],
            ],
          },
        }
      );
    } catch (err) {
      log.error('alert_destination error', { error: err.message });
    }
  });

  bot.action('set_dest:dm', async (ctx) => {
    try {
      await ctx.answerCbQuery();
      const user = await TgUser.findOne({ telegramId: ctx.from.id });
      if (!user) return;
      user.alertDestination = 'dm';
      user.targetChatId = ctx.chat.id;
      await user.save();
      return ctx.editMessageText('✅ Alerts will go to this DM.', {
        reply_markup: { inline_keyboard: [[{ text: '⬅️ Back', callback_data: 'settings' }]] },
      });
    } catch (err) {
      log.error('set_dest:dm error', { error: err.message });
    }
  });

  // ── Connect Custom Bot ────────────────────────────────────────
  bot.action('connect_bot', async (ctx) => {
    try {
      await ctx.answerCbQuery();
      const user = await TgUser.findOne({ telegramId: ctx.from.id });
      if (!user) return;

      user.state = 'awaiting_bot_token';
      await user.save();

      await ctx.editMessageText(
        '🤖 *Connect Your Bot*\n\n' +
        '1. Open @BotFather on Telegram\n' +
        '2. Create a new bot (/newbot)\n' +
        '3. Copy the API token\n' +
        '4. Send it to me here\n\n' +
        '⚠️ We only use your token to send alerts. We never read messages or access other data.',
        { parse_mode: 'Markdown', reply_markup: { inline_keyboard: [[{ text: '⬅️ Cancel', callback_data: 'settings' }]] } }
      );
    } catch (err) {
      log.error('connect_bot error', { error: err.message });
    }
  });

  registerStateHandler('awaiting_bot_token', async (ctx, user) => {
    const token = ctx.message.text.trim();

    // Validate token format
    if (!/^\d+:[A-Za-z0-9_-]+$/.test(token)) {
      return ctx.reply('❌ Invalid bot token format. It should look like: 123456789:ABCdefGHI...');
    }

    // Validate via Telegram getMe
    try {
      const res = await fetch(`https://api.telegram.org/bot${token}/getMe`);
      const data = await res.json();
      if (!data.ok) {
        return ctx.reply('❌ Invalid bot token. Please check and try again.');
      }

      const { encrypt } = require('../utils/crypto');
      user.customBotToken = encrypt(token);
      user.customBotUsername = `@${data.result.username}`;
      user.alertDestination = 'custom_bot';
      user.state = null;
      await user.save();

      return ctx.reply(
        `✅ Connected: ${user.customBotUsername}\n\nAlerts will come from ${user.customBotUsername}.\nAdd it to any group/channel for group alerts.`,
        {
          reply_markup: {
            inline_keyboard: [
              [{ text: '🧪 Send Test Alert', callback_data: 'test_alert' }],
              [{ text: '⬅️ Back', callback_data: 'settings' }],
            ],
          },
        }
      );
    } catch {
      return ctx.reply('❌ Could not validate token. Please try again.');
    }
  });

  // ── Group / Channel Destination ───────────────────────────────
  bot.action('set_dest_group', async (ctx) => {
    try {
      await ctx.answerCbQuery();
      await ctx.editMessageText(
        '👥 *Send alerts to a Group or Channel*\n\n' +
        '*Steps:*\n' +
        '1\\. Add me to the group/channel as admin\n' +
        '2\\. Type /link in the group\n' +
        '3\\. Done\\!',
        {
          parse_mode: 'MarkdownV2',
          reply_markup: {
            inline_keyboard: [
              [{ text: '⬅️ Back', callback_data: 'alert_destination' }],
            ],
          },
        }
      );
    } catch (err) {
      log.error('set_dest_group error', { error: err.message });
    }
  });

  // ── /link command — works in groups to set alert destination ──
  bot.command('link', async (ctx) => {
    try {
      // Delete the /link command to keep chat clean
      ctx.deleteMessage().catch(() => {});

      const chatType = ctx.chat?.type;

      // Only works in groups/supergroups/channels
      if (!chatType || chatType === 'private') {
        return ctx.reply('Use /link in a group or channel to send alerts there.');
      }

      const user = await TgUser.findOne({ telegramId: ctx.from.id });
      if (!user) {
        return ctx.reply('You don\'t have a SentinelCT account yet. DM me /start first.');
      }

      const chatId = ctx.chat.id;
      const title = ctx.chat.title || 'this group';

      user.alertDestination = 'group';
      user.targetChatId = chatId;
      user.state = null;
      await user.save();

      log.info('Group linked via /link command', { telegramId: user.telegramId, chatId, title });

      // Confirm in the group
      await ctx.reply(`✅ @${ctx.from.username || ctx.from.first_name}'s alerts will now go to this chat.`);

      // Also confirm in DM
      const botInstance = require('../bot/bot');
      await botInstance.telegram.sendMessage(
        user.telegramId,
        `✅ Alerts will go to: ${title}`,
        {
          reply_markup: {
            inline_keyboard: [
              [{ text: '🧪 Send Test Alert', callback_data: 'test_alert' }],
              [{ text: '⬅️ Back', callback_data: 'settings' }],
            ],
          },
        }
      ).catch(() => {});
    } catch (err) {
      log.error('/link error', { error: err.message });
    }
  });

  // ── Test Alert ────────────────────────────────────────────────
  bot.action('test_alert', async (ctx) => {
    try {
      await ctx.answerCbQuery();
      const user = await TgUser.findOne({ telegramId: ctx.from.id });
      if (!user) return;

      const testMsg =
        '🐦 @sentinelct_test\n\n' +
        '"This is a test alert from SentinelCT! 🚀"\n\n' +
        '❤️ 100  🔁 25  💬 5  👁️ 10K\n' +
        '⏱️ just now\n\n' +
        'Powered by SentinelCT';

      const { sendAlert } = require('../alerts/sender');
      await sendAlert(user, testMsg);

      await ctx.editMessageText('✅ Test alert sent! Check your destination.', {
        reply_markup: { inline_keyboard: [[{ text: '⬅️ Back', callback_data: 'settings' }]] },
      });
    } catch (err) {
      log.error('test_alert error', { error: err.message });
      ctx.reply('❌ Failed to send test alert. Check your bot token or group permissions.');
    }
  });
}

// ── Grid Builder ──────────────────────────────────────────────────

async function showNotificationGrid(ctx, user, mode) {
  const prefix = mode === 'preset' ? 'preset' : 'notify';
  const actionPrefix = mode === 'preset' ? 'toggle_preset' : 'toggle_notify';
  const title = mode === 'preset'
    ? '📋 *Preset Defaults*\n\nApplied to every NEW account you add.'
    : '🔧 *Notification Types*\n\nTap to toggle. Applies to ALL accounts unless overridden.';

  const rows = {};
  for (const t of TOGGLE_TYPES) {
    if (!rows[t.row]) rows[t.row] = [];
    const enabled = user[`${prefix}_${t.key}`];
    const icon = enabled ? '✅' : '❌';
    rows[t.row].push({
      text: `${t.label} ${icon}`,
      callback_data: `${actionPrefix}:${t.key}`,
    });
  }

  const keyboard = Object.values(rows);
  const backTarget = mode === 'preset' ? 'settings' : 'main_menu';
  keyboard.push([{ text: '⬅️ Back', callback_data: backTarget }]);

  await ctx.editMessageText(title, {
    parse_mode: 'Markdown',
    reply_markup: { inline_keyboard: keyboard },
  });
}

module.exports = { registerSettings };
