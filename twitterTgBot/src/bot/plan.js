const TgUser = require('../models/TgUser');
const config = require('../config');
const { formatDate } = require('./menu');
const log = require('../utils/logger')('Plan');

function registerPlan(bot) {
  // ── My Plan ───────────────────────────────────────────────────
  bot.action('plan', async (ctx) => {
    try {
      await ctx.answerCbQuery();
      const user = await TgUser.findOne({ telegramId: ctx.from.id });
      if (!user) return;

      const planConfig = config.PLANS[user.plan];
      const planLabel = planConfig ? planConfig.label : (user.plan === 'expired' ? 'Expired' : 'No Plan');
      const baseAccounts = user.baseAccountLimit || 0;
      const extra = user.extraAccounts || 0;
      const total = user.totalAccountLimit || 0;
      const expiry = user.subscriptionExpiresAt ? formatDate(user.subscriptionExpiresAt) : 'N/A';

      let priceInfo = '';
      if (planConfig && planConfig.price > 0) {
        priceInfo = `\n💰 Price: $${planConfig.price}/mo`;
        if (extra > 0) priceInfo += ` + extras`;
      }

      let text =
        `💎 *Your Plan*\n\n` +
        `📊 Plan: ${planLabel}\n` +
        `👤 Accounts: ${baseAccounts}${extra > 0 ? ` + ${extra} extra = ${total}` : ''} total\n` +
        `📅 ${user.plan === 'trial' ? 'Trial ends' : 'Renews'}: ${expiry}${priceInfo}`;

      if (user.plan === 'none' && !user.trialUsed) {
        text += `\n\n🎁 Free trial available: 10 accounts for 48 hours!`;
      }

      const buttons = [];
      if (user.plan === 'none' && !user.trialUsed) {
        buttons.push([{ text: '🚀 Start Free Trial', callback_data: 'start_trial' }]);
      }
      if (user.plan !== 'whale') {
        buttons.push([{ text: '⬆️ Upgrade Plan', callback_data: 'upgrade_plan' }]);
      }
      buttons.push([{ text: '➕ Buy Extra Accounts', callback_data: 'extra_packs' }]);
      buttons.push([{ text: '📜 Payment History', callback_data: 'payment_history' }]);
      if (user.plan !== 'none' && user.plan !== 'expired') {
        buttons.push([{ text: '❌ Cancel Subscription', callback_data: 'cancel_sub' }]);
      }
      buttons.push([{ text: '⬅️ Back', callback_data: 'main_menu' }]);

      await ctx.editMessageText(text, {
        parse_mode: 'Markdown',
        reply_markup: { inline_keyboard: buttons },
      });
    } catch (err) {
      log.error('plan error', { error: err.message });
    }
  });

  // ── Upgrade Plan ──────────────────────────────────────────────
  bot.action('upgrade_plan', async (ctx) => {
    try {
      await ctx.answerCbQuery();
      const user = await TgUser.findOne({ telegramId: ctx.from.id });
      if (!user) return;

      const currentPlan = user.plan;
      const plans = Object.entries(config.PLANS).filter(
        ([key]) => key !== 'trial' && key !== currentPlan
      );

      // Only show plans higher than current
      const order = ['starter', 'hunter', 'alpha', 'whale'];
      const currentIdx = order.indexOf(currentPlan);
      const upgradePlans = plans.filter(([key]) => order.indexOf(key) > currentIdx);

      if (upgradePlans.length === 0) {
        return ctx.editMessageText('🐋 You\'re already on the highest plan!', {
          reply_markup: { inline_keyboard: [[{ text: '⬅️ Back', callback_data: 'plan' }]] },
        });
      }

      const icons = { starter: '⭐', hunter: '🎯', alpha: '🌟', whale: '🐋' };
      const text = `⬆️ *Choose Plan*\n\nCurrent: ${config.PLANS[currentPlan]?.label || currentPlan}`;

      const buttons = upgradePlans.map(([key, p]) => [{
        text: `${icons[key] || '💎'} ${p.label} — ${p.accounts} accts — $${p.price}/mo`,
        callback_data: `select_plan:${key}`,
      }]);
      buttons.push([{ text: '⬅️ Back', callback_data: 'plan' }]);

      await ctx.editMessageText(text, {
        parse_mode: 'Markdown',
        reply_markup: { inline_keyboard: buttons },
      });
    } catch (err) {
      log.error('upgrade_plan error', { error: err.message });
    }
  });

  // ── Extra Packs ───────────────────────────────────────────────
  bot.action('extra_packs', async (ctx) => {
    try {
      await ctx.answerCbQuery();
      const text = '➕ *Extra Account Packs*\n\n$1/account/month. Renews with subscription.';

      const buttons = config.EXTRA_PACKS.map(p => [{
        text: `+${p.count} — $${p.price}/mo`,
        callback_data: `select_extra:${p.count}`,
      }]);
      // Two per row
      const rows = [];
      for (let i = 0; i < buttons.length; i += 2) {
        rows.push(buttons.slice(i, i + 2).flat());
      }
      rows.push([{ text: '⬅️ Back', callback_data: 'plan' }]);

      await ctx.editMessageText(text, {
        parse_mode: 'Markdown',
        reply_markup: { inline_keyboard: rows },
      });
    } catch (err) {
      log.error('extra_packs error', { error: err.message });
    }
  });

  // ── Select Plan → Payment (placeholder for Phase 5) ──────────
  bot.action(/^select_plan:(\w+)$/, async (ctx) => {
    try {
      await ctx.answerCbQuery();
      const planKey = ctx.match[1];
      const plan = config.PLANS[planKey];
      if (!plan) return;

      await ctx.editMessageText(
        `💳 *Subscribe to ${plan.label}*\n\n` +
        `Price: $${plan.price}/month\n` +
        `Accounts: ${plan.accounts}\n\n` +
        `Select cryptocurrency:`,
        {
          parse_mode: 'Markdown',
          reply_markup: {
            inline_keyboard: [
              [
                { text: 'ETH', callback_data: `pay:subscription:${planKey}:ethereum:ETH` },
                { text: 'USDC (Base)', callback_data: `pay:subscription:${planKey}:base:USDC` },
              ],
              [
                { text: 'SOL', callback_data: `pay:subscription:${planKey}:solana:SOL` },
                { text: 'USDC (SOL)', callback_data: `pay:subscription:${planKey}:solana:USDC` },
              ],
              [
                { text: 'BNB', callback_data: `pay:subscription:${planKey}:bsc:BNB` },
                { text: 'AVAX', callback_data: `pay:subscription:${planKey}:avalanche:AVAX` },
              ],
              [{ text: '⬅️ Back', callback_data: 'upgrade_plan' }],
            ],
          },
        }
      );
    } catch (err) {
      log.error('select_plan error', { error: err.message });
    }
  });

  bot.action(/^select_extra:(\d+)$/, async (ctx) => {
    try {
      await ctx.answerCbQuery();
      const count = parseInt(ctx.match[1], 10);
      const pack = config.EXTRA_PACKS.find(p => p.count === count);
      if (!pack) return;

      await ctx.editMessageText(
        `➕ *+${pack.count} Extra Accounts*\n\n` +
        `Price: $${pack.price}/month\n\n` +
        `Select cryptocurrency:`,
        {
          parse_mode: 'Markdown',
          reply_markup: {
            inline_keyboard: [
              [
                { text: 'ETH', callback_data: `pay:extra_pack:${count}:ethereum:ETH` },
                { text: 'USDC (Base)', callback_data: `pay:extra_pack:${count}:base:USDC` },
              ],
              [
                { text: 'SOL', callback_data: `pay:extra_pack:${count}:solana:SOL` },
                { text: 'USDC (SOL)', callback_data: `pay:extra_pack:${count}:solana:USDC` },
              ],
              [
                { text: 'BNB', callback_data: `pay:extra_pack:${count}:bsc:BNB` },
                { text: 'AVAX', callback_data: `pay:extra_pack:${count}:avalanche:AVAX` },
              ],
              [{ text: '⬅️ Back', callback_data: 'extra_packs' }],
            ],
          },
        }
      );
    } catch (err) {
      log.error('select_extra error', { error: err.message });
    }
  });

  // ── Payment: select crypto → create payment ──────────────────
  // Format: pay:{type}:{planOrCount}:{chain}:{tokenKey}
  // tokenKey: ETH, USDC, SOL, BNB, AVAX → mapped to 'native'/'usdc'
  bot.action(/^pay:(\w+):(\w+):(\w+):(\w+)$/, async (ctx) => {
    try {
      await ctx.answerCbQuery();
      const [, type, planOrCount, chain, tokenKey] = ctx.match;

      // Determine price
      let priceUsd, plan = null, extraCount = null;
      if (type === 'subscription' || type === 'upgrade') {
        plan = planOrCount;
        const planConfig = config.PLANS[plan];
        if (!planConfig) return;
        priceUsd = planConfig.price;
      } else if (type === 'extra_pack') {
        extraCount = parseInt(planOrCount, 10);
        const pack = config.EXTRA_PACKS.find(p => p.count === extraCount);
        if (!pack) return;
        priceUsd = pack.price;
      }

      if (!priceUsd || priceUsd <= 0) return;

      // Determine token type
      const tokenType = tokenKey === 'USDC' ? 'usdc' : 'native';

      // Show loading
      await ctx.editMessageText('⏳ Generating deposit address...');

      const { createPayment } = require('../payments/crypto');
      const payment = await createPayment({
        telegramUserId: ctx.from.id,
        type: type === 'upgrade' ? 'upgrade' : type,
        plan,
        extraAccountCount: extraCount,
        priceUsd,
        chain,
        tokenType,
      });

      const symbol = payment.tokenSymbol || tokenKey;
      const shortAddr = payment.depositAddress.length > 20
        ? payment.depositAddress.slice(0, 8) + '...' + payment.depositAddress.slice(-6)
        : payment.depositAddress;

      await ctx.editMessageText(
        `💳 *Send Payment*\n\n` +
        `Amount: \`${payment.expectedAmount}\` ${symbol}\n` +
        `Address:\n\`${payment.depositAddress}\`\n\n` +
        `⏱️ 30 minutes to complete\n\n` +
        `• Send exact amount or more\n` +
        `• Overpayment = extra days added\n` +
        `• Underpayment = not processed`,
        {
          parse_mode: 'Markdown',
          reply_markup: {
            inline_keyboard: [
              [{ text: '🔄 Check Status', callback_data: `check_pay:${payment.paymentId}` }],
              [{ text: '❌ Cancel', callback_data: 'plan' }],
            ],
          },
        }
      );
    } catch (err) {
      log.error('pay error', { error: err.message });
      await ctx.editMessageText(
        '❌ Failed to create payment. Please try again.',
        { reply_markup: { inline_keyboard: [[{ text: '⬅️ Back', callback_data: 'plan' }]] } }
      );
    }
  });

  // ── Check Payment Status ─────────────────────────────────────
  bot.action(/^check_pay:(.+)$/, async (ctx) => {
    try {
      await ctx.answerCbQuery();
      const paymentId = ctx.match[1];
      const TgPayment = require('../models/TgPayment');
      const payment = await TgPayment.findOne({ paymentId, telegramUserId: ctx.from.id });

      if (!payment) {
        return ctx.editMessageText('Payment not found.', {
          reply_markup: { inline_keyboard: [[{ text: '⬅️ Back', callback_data: 'plan' }]] },
        });
      }

      const statusEmoji = {
        pending: '⏳', partial: '⚠️', confirmed: '✅', credited: '✅', expired: '❌',
      };

      const emoji = statusEmoji[payment.status] || '❓';
      const symbol = payment.tokenSymbol || payment.token?.toUpperCase() || '';

      let text = `${emoji} *Payment Status: ${payment.status}*\n\n`;
      text += `Amount: \`${payment.expectedAmount}\` ${symbol}\n`;
      text += `Address:\n\`${payment.depositAddress}\`\n`;

      if (payment.receivedAmount) {
        text += `\nReceived: ${payment.receivedAmount} ${symbol}`;
      }

      if (payment.status === 'pending' || payment.status === 'partial') {
        const remaining = Math.max(0, Math.ceil((payment.expiresAt - Date.now()) / 60000));
        text += `\n\n⏱️ ${remaining} minutes remaining`;
      }

      const buttons = [];
      if (payment.status === 'pending' || payment.status === 'partial') {
        buttons.push([{ text: '🔄 Refresh', callback_data: `check_pay:${paymentId}` }]);
      }
      buttons.push([{ text: '⬅️ Back', callback_data: 'plan' }]);

      await ctx.editMessageText(text, {
        parse_mode: 'Markdown',
        reply_markup: { inline_keyboard: buttons },
      });
    } catch (err) {
      log.error('check_pay error', { error: err.message });
    }
  });

  // ── Payment History (stub) ────────────────────────────────────
  bot.action('payment_history', async (ctx) => {
    try {
      await ctx.answerCbQuery();
      const TgPayment = require('../models/TgPayment');
      const payments = await TgPayment.find({ telegramUserId: ctx.from.id })
        .sort({ createdAt: -1 })
        .limit(10);

      if (payments.length === 0) {
        return ctx.editMessageText('📜 No payments yet.', {
          reply_markup: { inline_keyboard: [[{ text: '⬅️ Back', callback_data: 'plan' }]] },
        });
      }

      let text = '📜 *Payment History*\n\n';
      for (const p of payments) {
        const status = p.status === 'credited' ? '✅' : p.status === 'expired' ? '❌' : '⏳';
        text += `${status} $${p.priceUsd} — ${p.type} — ${formatDate(p.createdAt)}\n`;
      }

      await ctx.editMessageText(text, {
        parse_mode: 'Markdown',
        reply_markup: { inline_keyboard: [[{ text: '⬅️ Back', callback_data: 'plan' }]] },
      });
    } catch (err) {
      log.error('payment_history error', { error: err.message });
    }
  });

  // ── Cancel Subscription ───────────────────────────────────────
  bot.action('cancel_sub', async (ctx) => {
    try {
      await ctx.answerCbQuery();
      await ctx.editMessageText(
        '⚠️ *Cancel Subscription?*\n\n' +
        'Your alerts will stop when the current period ends. Tracked accounts are saved.',
        {
          parse_mode: 'Markdown',
          reply_markup: {
            inline_keyboard: [
              [{ text: '❌ Yes, Cancel', callback_data: 'confirm_cancel' }],
              [{ text: '⬅️ Keep My Plan', callback_data: 'plan' }],
            ],
          },
        }
      );
    } catch (err) {
      log.error('cancel_sub error', { error: err.message });
    }
  });

  bot.action('confirm_cancel', async (ctx) => {
    try {
      await ctx.answerCbQuery();
      const user = await TgUser.findOne({ telegramId: ctx.from.id });
      if (!user) return;

      // Don't immediately expire — let it run until subscriptionExpiresAt
      await ctx.editMessageText(
        `✅ Subscription will not renew.\n\nYour plan remains active until ${formatDate(user.subscriptionExpiresAt)}.`,
        { reply_markup: { inline_keyboard: [[{ text: '⬅️ Back', callback_data: 'main_menu' }]] } }
      );
    } catch (err) {
      log.error('confirm_cancel error', { error: err.message });
    }
  });
}

module.exports = { registerPlan };
