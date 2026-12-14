const { Telegraf } = require('telegraf');
const { decrypt } = require('../utils/crypto');
const config = require('../config');
const log = require('../utils/logger')('Sender');

// Cache custom bot instances (token → { bot, lastUsed })
const botCache = new Map();
const BOT_CACHE_TTL = 30 * 60 * 1000; // 30 minutes
const BOT_CACHE_MAX = 200; // Max cached bot instances

/**
 * Send an alert message to a user's configured destination.
 * Supports media (photos/videos/gifs) when opts.media is provided.
 */
async function sendAlert(user, text, opts = {}) {
  try {
    const chatId = user.targetChatId || user.telegramId;
    const parseMode = opts.parse_mode || undefined;
    const replyMarkup = opts.reply_markup || undefined;
    const media = opts.media || [];

    let telegram;
    if (user.alertDestination === 'custom_bot' && user.customBotToken) {
      telegram = getCustomTelegram(user);
      if (!telegram) {
        // Fallback to our bot
        const bot = require('../bot/bot');
        telegram = bot.telegram;
      }
    } else {
      const bot = require('../bot/bot');
      telegram = bot.telegram;
    }

    // Send with media if available
    if (media.length > 0) {
      await sendWithMedia(telegram, chatId, text, media, parseMode, replyMarkup);
    } else {
      await telegram.sendMessage(chatId, text, {
        parse_mode: parseMode,
        reply_markup: replyMarkup,
        disable_web_page_preview: true,
      });
    }
  } catch (err) {
    const code = err.response?.error_code;
    const desc = err.response?.description || err.message || '';
    log.error('Send alert failed', { telegramId: user.telegramId, code, error: desc });

    const usingCustomBot = user.alertDestination === 'custom_bot' && user.customBotToken;

    // Only wipe the user's custom-bot config when the failure is unambiguously
    // a token-level problem (token revoked, bot deleted). Per-message content
    // errors (bad media URL, message too long, etc.) and transient errors
    // (rate limits, network) must NOT wipe their config — that just drops one
    // alert and leaves the destination intact.
    if (usingCustomBot && isFatalCustomBotError(code, desc)) {
      log.warn('Custom bot token is fatally broken, wiping config', {
        telegramId: user.telegramId, code, desc,
      });
      await handleCustomBotFailure(user, text, opts);
    } else if (code === 403 && !usingCustomBot) {
      // Official-bot DM blocked by user — log only, don't change config.
      log.warn('User blocked official bot', { telegramId: user.telegramId });
    }
  }
}

/**
 * Is this Telegram error a fatal, permanent failure of the user's custom bot
 * token? Only token-revoked / bot-deleted situations qualify. Everything else
 * (per-message content errors, kicked-from-chat, rate limits, transient
 * network errors) is treated as recoverable so we don't destroy the user's
 * delivery configuration over a single bad message.
 */
function isFatalCustomBotError(code, desc) {
  if (code === 401) return true;                  // Unauthorized — token dead
  if (/unauthorized/i.test(desc)) return true;    // belt-and-braces
  return false;
}

/**
 * Send message with media attachments.
 * Single photo → sendPhoto with caption
 * Single video/gif → sendVideo/sendAnimation with caption
 * Multiple media → sendMediaGroup + separate text if caption too long
 */
async function sendWithMedia(telegram, chatId, text, media, parseMode, replyMarkup) {
  // Telegram caption limit is 1024 chars
  const caption = text.length <= 1024 ? text : null;

  try {
    if (media.length === 1) {
      const item = media[0];
      if (item.type === 'photo') {
        await telegram.sendPhoto(chatId, item.url, {
          caption: caption || undefined,
          parse_mode: caption ? parseMode : undefined,
          reply_markup: replyMarkup,
        });
      } else if (item.type === 'gif') {
        await telegram.sendAnimation(chatId, item.url, {
          caption: caption || undefined,
          parse_mode: caption ? parseMode : undefined,
          reply_markup: replyMarkup,
        });
      } else {
        // video
        await telegram.sendVideo(chatId, item.url, {
          caption: caption || undefined,
          parse_mode: caption ? parseMode : undefined,
          reply_markup: replyMarkup,
        });
      }
      // If caption was too long, send text separately
      if (!caption) {
        await telegram.sendMessage(chatId, text, {
          parse_mode: parseMode,
          reply_markup: replyMarkup,
          disable_web_page_preview: true,
        });
      }
    } else {
      // Multiple media → sendMediaGroup
      const mediaGroup = media.slice(0, 10).map((item, i) => {
        const base = { media: item.url };
        if (i === 0 && caption) {
          base.caption = caption;
          base.parse_mode = parseMode;
        }
        if (item.type === 'video') return { type: 'video', ...base };
        if (item.type === 'gif') return { type: 'animation', ...base };
        return { type: 'photo', ...base };
      });

      await telegram.sendMediaGroup(chatId, mediaGroup);

      // sendMediaGroup doesn't support reply_markup, so send buttons separately if needed
      if (!caption) {
        await telegram.sendMessage(chatId, text, {
          parse_mode: parseMode,
          reply_markup: replyMarkup,
          disable_web_page_preview: true,
        });
      } else if (replyMarkup) {
        await telegram.sendMessage(chatId, '⬇️', {
          reply_markup: replyMarkup,
          disable_web_page_preview: true,
        });
      }
    }
  } catch (mediaErr) {
    // Media send failed (bad URL, expired CDN, wrong content type) — fall back to text-only
    const desc = mediaErr.response?.description || mediaErr.message || '';
    log.warn('Media send failed, falling back to text-only', { chatId, error: desc });
    await telegram.sendMessage(chatId, text, {
      parse_mode: parseMode,
      reply_markup: replyMarkup,
      disable_web_page_preview: true,
    });
  }
}

function getCustomTelegram(user) {
  try {
    const token = decrypt(user.customBotToken);
    if (!token) return null;

    let cached = botCache.get(token);
    if (!cached || Date.now() - cached.lastUsed > BOT_CACHE_TTL) {
      // Evict oldest entry if at capacity
      if (!cached && botCache.size >= BOT_CACHE_MAX) {
        let oldestKey = null, oldestTime = Infinity;
        for (const [k, v] of botCache) {
          if (v.lastUsed < oldestTime) { oldestTime = v.lastUsed; oldestKey = k; }
        }
        if (oldestKey) botCache.delete(oldestKey);
      }
      cached = { bot: new Telegraf(token), lastUsed: Date.now() };
      botCache.set(token, cached);
    }
    cached.lastUsed = Date.now();
    return cached.bot.telegram;
  } catch {
    return null;
  }
}

async function handleCustomBotFailure(user, text, opts) {
  log.error('Custom bot send failed, falling back to DM', { telegramId: user.telegramId });
  const bot = require('../bot/bot');
  try {
    await bot.telegram.sendMessage(user.telegramId, text, {
      parse_mode: opts.parse_mode,
      reply_markup: opts.reply_markup,
      disable_web_page_preview: true,
    });
    await bot.telegram.sendMessage(user.telegramId,
      `⚠️ Your bot ${user.customBotUsername || ''} is disconnected. Alerts switched to DM.\n\nReconnect via Settings → Connect My Bot.`
    );
  } catch {
    // Both failed
  }

  const TgUser = require('../models/TgUser');
  await TgUser.updateOne({ telegramId: user.telegramId }, {
    alertDestination: 'dm',
    customBotToken: null,
    customBotUsername: null,
    targetChatId: user.telegramId,
  });
}

// Clean expired bot cache entries periodically
setInterval(() => {
  const now = Date.now();
  for (const [token, cached] of botCache) {
    if (now - cached.lastUsed > BOT_CACHE_TTL) {
      botCache.delete(token);
    }
  }
}, 10 * 60 * 1000);

module.exports = { sendAlert };
