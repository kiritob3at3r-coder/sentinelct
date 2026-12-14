const TgUser = require('../models/TgUser');
const log = require('../utils/logger')('MsgHandler');

/**
 * Routes free-text messages based on user.state.
 * States like "awaiting_username", "awaiting_bulk", "awaiting_bot_token", etc.
 * Each handler module registers its own state processor.
 */

const stateHandlers = {};

function registerStateHandler(state, handler) {
  stateHandlers[state] = handler;
}

/**
 * Delete user's message to keep the chat clean (best-effort).
 * Silently fails if bot lacks permission (e.g. in groups without delete rights).
 */
function deleteUserMessage(ctx) {
  ctx.deleteMessage().catch(() => {});
}

function registerMessageHandler(bot) {
  bot.on('text', async (ctx) => {
    try {
      // Ignore commands — /start is handled separately
      if (ctx.message.text.startsWith('/')) return;

      const user = await TgUser.findOne({ telegramId: ctx.from.id });
      if (!user || !user.state) return;

      // Delete user's input message to keep chat clean
      deleteUserMessage(ctx);

      // Forwarded text messages in awaiting_forward state should be handled here too
      const handler = stateHandlers[user.state];
      if (handler) {
        await handler(ctx, user);
      }
    } catch (err) {
      log.error('Message handler error', { error: err.message });
    }
  });

}

module.exports = { registerMessageHandler, registerStateHandler, deleteUserMessage };
