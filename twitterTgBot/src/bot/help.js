const log = require('../utils/logger')('Help');

function registerHelp(bot) {
  bot.action('help', async (ctx) => {
    try {
      await ctx.answerCbQuery();

      const text =
        '❓ *Help*\n\n' +
        '🛡️ SentinelCT monitors Twitter accounts and sends you instant alerts in Telegram. ' +
        'With automatic crypto contract detection and live token data.\n\n' +
        '*Quick Start:*\n' +
        '1. Add accounts to track\n' +
        '2. Configure notification types\n' +
        '3. Get alerts with token data + trading links';

      await ctx.editMessageText(text, {
        parse_mode: 'Markdown',
        reply_markup: {
          inline_keyboard: [
            [{ text: 'How fast are alerts?', callback_data: 'help_speed' }],
            [{ text: 'What is OCR?', callback_data: 'help_ocr' }],
            [{ text: 'How to use my own bot?', callback_data: 'help_custom_bot' }],
            [{ text: 'How to send alerts to a group?', callback_data: 'help_group' }],
            [{ text: 'How does billing work?', callback_data: 'help_billing' }],
            [
              { text: '🌐 Website', url: 'https://sentinel-ct.fun' },
              { text: '🐦 Twitter', url: 'https://x.com/sentinel_ct' },
              { text: '💬 Community', url: 'https://t.me/sentinelct' },
            ],
            [{ text: '⬅️ Back', callback_data: 'main_menu' }],
          ],
        },
      });
    } catch (err) {
      log.error('help error', { error: err.message });
    }
  });

  const helpTexts = {
    help_speed: {
      text: '⚡ *Alert Speed*\n\nAlerts arrive in under 1 second after a tweet is posted. We use real-time streaming, not polling.',
    },
    help_ocr: {
      text: '🖼️ *OCR (Image Text Recognition)*\n\nWhen enabled, we scan images in tweets for crypto contract addresses. This catches contracts posted as screenshots rather than text.',
    },
    help_custom_bot: {
      text: '🤖 *Custom Bot*\n\nYou can connect your own Telegram bot to deliver alerts. Create one via @BotFather, send us the token, and alerts come from YOUR bot. Useful for groups/channels where you want your own branding.',
    },
    help_group: {
      text: '👥 *Group Alerts*\n\n1. Add the bot to your group/channel as admin\n2. Give it permission to post\n3. Go to Settings → Alert Destination → Group\n4. Forward any message from that group to us\n\nAlerts will go to that group.',
    },
    help_billing: {
      text: '💰 *Billing*\n\nSubscriptions are monthly, paid in crypto (ETH, SOL, USDC, BNB, AVAX). No auto-renewal — you manually renew before expiry. Credits never expire. If you overpay, extra days are added.',
    },
  };

  for (const [key, { text }] of Object.entries(helpTexts)) {
    bot.action(key, async (ctx) => {
      try {
        await ctx.answerCbQuery();
        await ctx.editMessageText(text, {
          parse_mode: 'Markdown',
          reply_markup: { inline_keyboard: [[{ text: '��️ Back', callback_data: 'help' }]] },
        });
      } catch (err) {
        log.error(`${key} error`, { error: err.message });
      }
    });
  }
}

module.exports = { registerHelp };
