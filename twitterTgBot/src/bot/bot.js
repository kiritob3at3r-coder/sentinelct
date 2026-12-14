const { Telegraf } = require('telegraf');
const config = require('../config');
const log = require('../utils/logger')('Bot');

const bot = new Telegraf(config.TG_BOT_TOKEN);

// Global error handler
bot.catch((err, ctx) => {
  log.error('Bot error', { error: err.message, update: ctx?.update?.update_id });
});

module.exports = bot;
