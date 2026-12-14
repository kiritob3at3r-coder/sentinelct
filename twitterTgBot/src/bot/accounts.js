const TgUser = require('../models/TgUser');
const TgTrackedAccount = require('../models/TgTrackedAccount');
const { parseUsername, parseUsernames, formatNumber } = require('../utils/telegram');
const { registerStateHandler } = require('./messageHandler');
const { showMainMenu } = require('./menu');
const config = require('../config');
const log = require('../utils/logger')('Accounts');

const ITEMS_PER_PAGE = 10;

function registerAccounts(bot) {
  // ── My Accounts (paginated list) ──────────────────────────────
  bot.action(/^my_accounts(?::(\d+))?$/, async (ctx) => {
    try {
      await ctx.answerCbQuery();
      const user = await TgUser.findOne({ telegramId: ctx.from.id });
      if (!user) return;

      const page = parseInt(ctx.match[1] || '0', 10);
      const total = await TgTrackedAccount.countDocuments({ telegramUserId: user.telegramId });
      const totalPages = Math.max(1, Math.ceil(total / ITEMS_PER_PAGE));
      const accounts = await TgTrackedAccount.find({ telegramUserId: user.telegramId })
        .sort({ addedAt: -1 })
        .skip(page * ITEMS_PER_PAGE)
        .limit(ITEMS_PER_PAGE);

      let text = `📋 <b>Tracked Accounts</b> (${user.trackedCount}/${user.totalAccountLimit})\n\n`;

      if (accounts.length === 0) {
        text += '<i>No accounts tracked yet.</i>\n';
      } else {
        for (const acc of accounts) {
          const icon = acc.isActive ? '🟢' : '🔴';
          const paused = acc.isActive ? '' : ' (paused)';
          text += `${icon} @${acc.twitterUsername}${paused}\n`;
        }
      }

      const navRow = [];
      if (page > 0) navRow.push({ text: '◀️ Prev', callback_data: `my_accounts:${page - 1}` });
      navRow.push({ text: `${page + 1}/${totalPages}`, callback_data: 'noop' });
      if (page < totalPages - 1) navRow.push({ text: '▶️ Next', callback_data: `my_accounts:${page + 1}` });

      const keyboard = [
        navRow,
        [
          { text: '➕ Add', callback_data: 'add_account' },
          { text: '📥 Bulk Import', callback_data: 'bulk_import' },
        ],
        [
          { text: '⏸️ Pause All', callback_data: 'pause_all' },
          { text: '▶️ Resume All', callback_data: 'resume_all' },
        ],
        [{ text: '🗑️ Remove Account', callback_data: 'remove_account' }],
        [{ text: '⬅️ Back', callback_data: 'main_menu' }],
      ];

      await ctx.editMessageText(text, { parse_mode: 'HTML', reply_markup: { inline_keyboard: keyboard } });
    } catch (err) {
      log.error('my_accounts error', { error: err.message });
    }
  });

  bot.action('noop', (ctx) => ctx.answerCbQuery());

  // ── Add Account ───────────────────────────────────────────────
  bot.action('add_account', async (ctx) => {
    try {
      await ctx.answerCbQuery();
      const user = await TgUser.findOne({ telegramId: ctx.from.id });
      if (!user) return;

      if (!hasActiveSubscription(user)) {
        return ctx.editMessageText(
          '⚠️ You need an active plan to add accounts.',
          { reply_markup: { inline_keyboard: [[{ text: '💎 View Plans', callback_data: 'plan' }], [{ text: '⬅️ Back', callback_data: 'main_menu' }]] } }
        );
      }

      if (user.trackedCount >= user.totalAccountLimit) {
        return ctx.editMessageText(
          `⚠️ You're tracking ${user.trackedCount}/${user.totalAccountLimit} accounts. Upgrade or buy extra packs.`,
          { reply_markup: { inline_keyboard: [[{ text: '⬆️ Upgrade', callback_data: 'plan' }], [{ text: '⬅️ Back', callback_data: 'main_menu' }]] } }
        );
      }

      user.state = 'awaiting_username';
      await user.save();

      await ctx.editMessageText(
        '➕ *Add Twitter Account*\n\n' +
        'Send me a Twitter username (without @) or a profile URL.\n\n' +
        'Examples:\n• pumpdotfun\n• https://x.com/pumpdotfun',
        { parse_mode: 'Markdown', reply_markup: { inline_keyboard: [[{ text: '⬅️ Cancel', callback_data: 'main_menu' }]] } }
      );
    } catch (err) {
      log.error('add_account error', { error: err.message });
    }
  });

  // ── Handle username input ─────────────────────────────────────
  registerStateHandler('awaiting_username', async (ctx, user) => {
    const username = parseUsername(ctx.message.text);
    if (!username) {
      return ctx.reply('❌ Invalid username. Send a Twitter username or profile URL.', {
        reply_markup: { inline_keyboard: [[{ text: '⬅️ Cancel', callback_data: 'main_menu' }]] },
      });
    }

    await addSingleAccount(ctx, user, username);
  });

  // ── Bulk Import ───────────────────────────────────────────────
  bot.action('bulk_import', async (ctx) => {
    try {
      await ctx.answerCbQuery();
      const user = await TgUser.findOne({ telegramId: ctx.from.id });
      if (!user) return;

      if (!hasActiveSubscription(user)) {
        return ctx.editMessageText(
          '⚠️ You need an active plan to add accounts.',
          { reply_markup: { inline_keyboard: [[{ text: '💎 View Plans', callback_data: 'plan' }], [{ text: '⬅️ Back', callback_data: 'main_menu' }]] } }
        );
      }

      const remaining = user.totalAccountLimit - user.trackedCount;

      user.state = 'awaiting_bulk';
      await user.save();

      await ctx.editMessageText(
        `📥 *Bulk Import*\n\n` +
        `Send me usernames — one per line or comma-separated.\n` +
        `Max: ${remaining} accounts.\n\n` +
        `Example:\npumpdotfun, elonmusk, vitalikbuterin`,
        { parse_mode: 'Markdown', reply_markup: { inline_keyboard: [[{ text: '⬅️ Cancel', callback_data: 'main_menu' }]] } }
      );
    } catch (err) {
      log.error('bulk_import error', { error: err.message });
    }
  });

  registerStateHandler('awaiting_bulk', async (ctx, user) => {
    const usernames = parseUsernames(ctx.message.text);
    if (usernames.length === 0) {
      return ctx.reply('❌ No valid usernames found. Try again.', {
        reply_markup: { inline_keyboard: [[{ text: '⬅️ Cancel', callback_data: 'main_menu' }]] },
      });
    }

    await bulkImportAccounts(ctx, user, usernames);
  });

  // ── Remove Account ────────────────────────────────────────────
  bot.action('remove_account', async (ctx) => {
    try {
      await ctx.answerCbQuery();
      const user = await TgUser.findOne({ telegramId: ctx.from.id });
      if (!user) return;

      user.state = 'awaiting_remove';
      await user.save();

      await ctx.editMessageText(
        '🗑️ *Remove Account*\n\nSend the username to remove (without @).',
        { parse_mode: 'Markdown', reply_markup: { inline_keyboard: [[{ text: '⬅️ Cancel', callback_data: 'main_menu' }]] } }
      );
    } catch (err) {
      log.error('remove_account error', { error: err.message });
    }
  });

  registerStateHandler('awaiting_remove', async (ctx, user) => {
    const username = parseUsername(ctx.message.text);
    if (!username) {
      return ctx.reply('❌ Invalid username.');
    }

    const deleted = await TgTrackedAccount.findOneAndDelete({
      telegramUserId: user.telegramId,
      twitterUsername: username,
    });

    if (!deleted) {
      return ctx.reply(`❌ You're not tracking @${username}.`, {
        reply_markup: { inline_keyboard: [[{ text: '⬅️ Back', callback_data: 'my_accounts' }]] },
      });
    }

    user.trackedCount = Math.max(0, user.trackedCount - 1);
    user.state = null;
    await user.save();

    // Emit unsubscribe event (Phase 3 will handle this)
    const { getStreamManager } = require('../stream/subscriptions');
    const sm = getStreamManager();
    if (sm) sm.userRemoved(user.telegramId, username);

    return ctx.reply(
      `✅ Removed @${username}`,
      { reply_markup: { inline_keyboard: [[{ text: '📋 My Accounts', callback_data: 'my_accounts' }], [{ text: '⬅️ Back', callback_data: 'main_menu' }]] } }
    );
  });

  // ── Pause / Resume All ────────────────────────────────────────
  bot.action('pause_all', async (ctx) => {
    try {
      await ctx.answerCbQuery();
      const user = await TgUser.findOne({ telegramId: ctx.from.id });
      if (!user) return;
      await TgTrackedAccount.updateMany({ telegramUserId: user.telegramId }, { isActive: false });
      return ctx.editMessageText('⏸️ All accounts paused.', {
        reply_markup: { inline_keyboard: [[{ text: '▶️ Resume All', callback_data: 'resume_all' }], [{ text: '⬅️ Back', callback_data: 'my_accounts' }]] },
      });
    } catch (err) {
      log.error('pause_all error', { error: err.message });
    }
  });

  bot.action('resume_all', async (ctx) => {
    try {
      await ctx.answerCbQuery();
      const user = await TgUser.findOne({ telegramId: ctx.from.id });
      if (!user) return;
      await TgTrackedAccount.updateMany({ telegramUserId: user.telegramId }, { isActive: true });
      return ctx.editMessageText('▶️ All accounts resumed.', {
        reply_markup: { inline_keyboard: [[{ text: '📋 My Accounts', callback_data: 'my_accounts' }], [{ text: '⬅️ Back', callback_data: 'main_menu' }]] },
      });
    } catch (err) {
      log.error('resume_all error', { error: err.message });
    }
  });

  // ── Account detail (tap on account) ───────────────────────────
  bot.action(/^account_detail:(.+)$/, async (ctx) => {
    try {
      await ctx.answerCbQuery();
      const username = ctx.match[1];
      const user = await TgUser.findOne({ telegramId: ctx.from.id });
      if (!user) return;

      const acc = await TgTrackedAccount.findOne({ telegramUserId: user.telegramId, twitterUsername: username });
      if (!acc) return ctx.editMessageText(`Account @${username} not found.`);
      return renderAccountDetail(ctx, acc);
    } catch (err) {
      log.error('account_detail error', { error: err.message });
    }
  });

  bot.action(/^pause_account:(.+)$/, async (ctx) => {
    try {
      await ctx.answerCbQuery('Paused');
      const username = ctx.match[1];
      const user = await TgUser.findOne({ telegramId: ctx.from.id });
      if (!user) return;
      await TgTrackedAccount.updateOne(
        { telegramUserId: user.telegramId, twitterUsername: username },
        { isActive: false }
      );
      // Re-render detail
      const acc = await TgTrackedAccount.findOne({ telegramUserId: user.telegramId, twitterUsername: username });
      if (acc) return renderAccountDetail(ctx, acc);
    } catch (err) {
      log.error('pause_account error', { error: err.message });
    }
  });

  bot.action(/^resume_account:(.+)$/, async (ctx) => {
    try {
      await ctx.answerCbQuery('Resumed');
      const username = ctx.match[1];
      const user = await TgUser.findOne({ telegramId: ctx.from.id });
      if (!user) return;
      await TgTrackedAccount.updateOne(
        { telegramUserId: user.telegramId, twitterUsername: username },
        { isActive: true }
      );
      const acc = await TgTrackedAccount.findOne({ telegramUserId: user.telegramId, twitterUsername: username });
      if (acc) return renderAccountDetail(ctx, acc);
    } catch (err) {
      log.error('resume_account error', { error: err.message });
    }
  });

  bot.action(/^confirm_remove:(.+)$/, async (ctx) => {
    try {
      await ctx.answerCbQuery();
      const username = ctx.match[1];
      await ctx.editMessageText(
        `Are you sure you want to remove @${username}?`,
        {
          reply_markup: {
            inline_keyboard: [
              [{ text: '✅ Yes, Remove', callback_data: `do_remove:${username}` }],
              [{ text: '⬅️ Cancel', callback_data: `account_detail:${username}` }],
            ],
          },
        }
      );
    } catch (err) {
      log.error('confirm_remove error', { error: err.message });
    }
  });

  bot.action(/^do_remove:(.+)$/, async (ctx) => {
    try {
      await ctx.answerCbQuery();
      const username = ctx.match[1];
      const user = await TgUser.findOne({ telegramId: ctx.from.id });
      if (!user) return;

      const deleted = await TgTrackedAccount.findOneAndDelete({
        telegramUserId: user.telegramId,
        twitterUsername: username,
      });

      if (deleted) {
        user.trackedCount = Math.max(0, user.trackedCount - 1);
        await user.save();
        const { getStreamManager } = require('../stream/subscriptions');
        const sm = getStreamManager();
        if (sm) sm.userRemoved(user.telegramId, username);
      }

      await ctx.editMessageText(`✅ Removed @${username}`, {
        reply_markup: { inline_keyboard: [[{ text: '📋 My Accounts', callback_data: 'my_accounts' }]] },
      });
    } catch (err) {
      log.error('do_remove error', { error: err.message });
    }
  });
}

function escHtml(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

async function renderAccountDetail(ctx, acc) {
  const status = acc.isActive ? '🟢 Active' : '🔴 Paused';
  const lastAlert = acc.lastAlertAt ? timeAgo(acc.lastAlertAt) : 'Never';
  const username = acc.twitterUsername;

  const text =
    `👤 <b>@${escHtml(username)}</b>\n\n` +
    `Alerts received: ${acc.alertCount}\n` +
    `Added: ${formatDate(acc.addedAt)}\n` +
    `Last alert: ${lastAlert}\n` +
    `Status: ${status}`;

  const toggleText = acc.isActive ? '⏸️ Pause' : '▶️ Resume';
  const toggleAction = acc.isActive ? `pause_account:${username}` : `resume_account:${username}`;

  await ctx.editMessageText(text, {
    parse_mode: 'HTML',
    reply_markup: {
      inline_keyboard: [
        [
          { text: toggleText, callback_data: toggleAction },
          { text: '🗑️ Remove', callback_data: `confirm_remove:${username}` },
        ],
        [{ text: '⬅️ Back', callback_data: 'my_accounts' }],
      ],
    },
  });
}

// ── Helpers ───────────────────────────────────────────────────────

async function addSingleAccount(ctx, user, username) {
  // Check limit
  if (user.trackedCount >= user.totalAccountLimit) {
    user.state = null;
    await user.save();
    return ctx.reply(
      `⚠️ Account limit reached (${user.trackedCount}/${user.totalAccountLimit}). Upgrade or buy extra packs.`,
      { reply_markup: { inline_keyboard: [[{ text: '⬆️ Upgrade', callback_data: 'plan' }], [{ text: '⬅️ Back', callback_data: 'main_menu' }]] } }
    );
  }

  // Check duplicate
  const exists = await TgTrackedAccount.findOne({
    telegramUserId: user.telegramId,
    twitterUsername: username,
  });
  if (exists) {
    return ctx.reply(`You're already tracking @${username}.`, {
      reply_markup: { inline_keyboard: [[{ text: '➕ Add Another', callback_data: 'add_account' }], [{ text: '⬅️ Back', callback_data: 'my_accounts' }]] },
    });
  }

  // Validate via API
  let profile = null;
  try {
    profile = await resolveTwitterUser(username);
  } catch {
    // API unavailable — add anyway with limited info
  }

  if (profile === false) {
    return ctx.reply(`❌ Twitter user @${username} not found.`, {
      reply_markup: { inline_keyboard: [[{ text: '➕ Try Again', callback_data: 'add_account' }], [{ text: '⬅️ Back', callback_data: 'main_menu' }]] },
    });
  }

  await TgTrackedAccount.create({
    telegramUserId: user.telegramId,
    twitterUsername: username,
    twitterId: profile?.userId || null,
    displayName: profile?.name || username,
  });

  user.trackedCount += 1;
  user.state = null;
  await user.save();

  // Emit subscribe event (Phase 3 will handle this)
  const { getStreamManager } = require('../stream/subscriptions');
  const sm = getStreamManager();
  if (sm) sm.userAdded(user.telegramId, username);

  const followers = profile?.followers ? ` (${formatNumber(profile.followers)} followers)` : '';
  const bio = profile?.description ? `\n📝 ${profile.description.slice(0, 100)}` : '';

  return ctx.reply(
    `✅ Added @${username}${followers}${bio}\n\nAlerts start within ~30 seconds.`,
    { reply_markup: { inline_keyboard: [[{ text: '➕ Add Another', callback_data: 'add_account' }], [{ text: '⬅️ Back to Accounts', callback_data: 'my_accounts' }]] } }
  );
}

async function bulkImportAccounts(ctx, user, usernames) {
  const remaining = user.totalAccountLimit - user.trackedCount;
  const toAdd = usernames.slice(0, remaining);

  const added = [];
  const alreadyTracked = [];
  const notFound = [];

  for (const username of toAdd) {
    const exists = await TgTrackedAccount.findOne({
      telegramUserId: user.telegramId,
      twitterUsername: username,
    });
    if (exists) {
      alreadyTracked.push(username);
      continue;
    }

    // Validate via API (best-effort)
    let profile = null;
    try {
      profile = await resolveTwitterUser(username);
    } catch {
      // continue without validation
    }

    if (profile === false) {
      notFound.push(username);
      continue;
    }

    await TgTrackedAccount.create({
      telegramUserId: user.telegramId,
      twitterUsername: username,
      twitterId: profile?.userId || null,
      displayName: profile?.name || username,
    });
    added.push(username);

    const { getStreamManager } = require('../stream/subscriptions');
    const sm = getStreamManager();
    if (sm) sm.userAdded(user.telegramId, username);
  }

  user.trackedCount += added.length;
  user.state = null;
  await user.save();

  let text = '📥 <b>Import Results</b>\n\n';
  if (added.length) text += `✅ Added: ${added.length} (${added.map(u => `@${u}`).join(', ')})\n`;
  if (alreadyTracked.length) text += `⚠️ Already tracked: ${alreadyTracked.length} (${alreadyTracked.map(u => `@${u}`).join(', ')})\n`;
  if (notFound.length) text += `❌ Not found: ${notFound.length} (${notFound.map(u => `@${u}`).join(', ')})\n`;
  text += `📊 Now tracking: ${user.trackedCount}/${user.totalAccountLimit}`;

  return ctx.reply(text, {
    parse_mode: 'HTML',
    reply_markup: { inline_keyboard: [[{ text: '⬅️ Back to Accounts', callback_data: 'my_accounts' }]] },
  });
}

async function resolveTwitterUser(username) {
  const config = require('../config');
  if (!config.INTERNAL_API_KEY || config.INTERNAL_API_KEY.includes('placeholder')) return null;

  try {
    const url = `${config.API_URL}/user/info?username=${encodeURIComponent(username)}`;
    const res = await fetch(url, {
      headers: { 'X-API-Key': config.INTERNAL_API_KEY },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return false;
    const body = await res.json();
    if (body.status === 'success' && body.data) {
      return body.data;
    }
    return false;
  } catch {
    return null; // API unavailable
  }
}

function hasActiveSubscription(user) {
  if (user.plan === 'none' || user.plan === 'expired') return false;
  if (user.plan === 'trial') return user.trialExpiresAt && user.trialExpiresAt > new Date();
  return user.subscriptionExpiresAt && user.subscriptionExpiresAt > new Date();
}

function formatDate(date) {
  return new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function timeAgo(date) {
  const diff = Date.now() - new Date(date).getTime();
  if (diff < 60000) return 'just now';
  if (diff < 3600000) return `${Math.floor(diff / 60000)} min ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  return `${Math.floor(diff / 86400000)}d ago`;
}

module.exports = { registerAccounts, hasActiveSubscription };
