const TgUser = require('../models/TgUser');
const { showMainMenu } = require('./menu');
const config = require('../config');
const log = require('../utils/logger')('Start');

function registerStart(bot) {
  bot.start(async (ctx) => {
    try {
      // Delete the /start command message to keep chat clean
      ctx.deleteMessage().catch(() => {});

      const tgUser = ctx.from;
      const telegramId = tgUser.id;

      // Find or create user
      let user = await TgUser.findOne({ telegramId });

      if (!user) {
        user = await TgUser.create({
          telegramId,
          username: tgUser.username || null,
          firstName: tgUser.first_name || '',
          lastName: tgUser.last_name || '',
          languageCode: tgUser.language_code || 'en',
          plan: 'none',
          baseAccountLimit: 0,
          totalAccountLimit: 0,
          targetChatId: ctx.chat.id,
        });
        log.info('New user registered', { telegramId, username: tgUser.username });

        // Show welcome message
        return ctx.reply(
          `🛡️ *SentinelCT — Twitter Alerts for Crypto*\n\n` +
          `Monitor any Twitter account\\. Get instant alerts when they tweet\\. ` +
          `Automatic contract detection with live prices and trading links\\.\n\n` +
          `🎁 *Free trial:* 10 accounts for 48 hours`,
          {
            parse_mode: 'MarkdownV2',
            reply_markup: {
              inline_keyboard: [
                [{ text: '🚀 Start Free Trial', callback_data: 'start_trial' }],
                [{ text: '📖 How It Works', callback_data: 'help' }],
              ],
            },
          }
        );
      }

      // Existing user — update profile info
      user.username = tgUser.username || user.username;
      user.firstName = tgUser.first_name || user.firstName;
      user.lastName = tgUser.last_name || user.lastName;
      if (!user.targetChatId) user.targetChatId = ctx.chat.id;
      await user.save();

      return showMainMenu(ctx, user);
    } catch (err) {
      log.error('/start error', { error: err.message });
      return ctx.reply('Something went wrong. Please try again.');
    }
  });

  // Trial activation
  bot.action('start_trial', async (ctx) => {
    try {
      await ctx.answerCbQuery();
      const telegramId = ctx.from.id;
      const user = await TgUser.findOne({ telegramId });

      if (!user) return ctx.reply('Please press /start first.');

      if (user.trialUsed) {
        return ctx.reply(
          '⚠️ You\'ve already used your free trial.\n\nChoose a plan to continue:',
          {
            reply_markup: {
              inline_keyboard: [
                [{ text: '💎 View Plans', callback_data: 'plan' }],
                [{ text: '⬅️ Back', callback_data: 'main_menu' }],
              ],
            },
          }
        );
      }

      // Activate trial
      const trialPlan = config.PLANS.trial;
      user.plan = 'trial';
      user.trialUsed = true;
      user.trialExpiresAt = new Date(Date.now() + trialPlan.duration);
      user.subscriptionExpiresAt = user.trialExpiresAt;
      user.baseAccountLimit = trialPlan.accounts;
      user.totalAccountLimit = trialPlan.accounts + user.extraAccounts;
      user.state = null;
      await user.save();

      log.info('Trial activated', { telegramId });

      await ctx.editMessageText(
        `✅ *Trial activated\\!*\n\n` +
        `📊 Plan: Trial \\(10 accounts\\)\n` +
        `📅 Expires: ${escapeDate(user.trialExpiresAt)}\n\n` +
        `Start adding accounts to track\\!`,
        {
          parse_mode: 'MarkdownV2',
          reply_markup: {
            inline_keyboard: [
              [{ text: '➕ Add Account', callback_data: 'add_account' }],
              [{ text: '📋 Main Menu', callback_data: 'main_menu' }],
            ],
          },
        }
      );
    } catch (err) {
      log.error('Trial activation error', { error: err.message });
      return ctx.reply('Something went wrong. Please try again.');
    }
  });
}

function escapeDate(date) {
  return new Date(date).toLocaleDateString('en-US', {
    month: 'long', day: 'numeric', year: 'numeric',
  }).replace(/[.]/g, '\\.');
}

module.exports = { registerStart };
