/**
 * Payment monitor — checks pending/partial payments every 15 seconds.
 * On confirmation, calls subscription.js to activate the plan.
 */
const { ethers } = require('ethers');
const { Connection, PublicKey } = require('@solana/web3.js');
const config = require('../config');
const TgPayment = require('../models/TgPayment');
const subscription = require('./subscription');
const bot = require('../bot/bot');
const log = require('../utils/logger')('PaymentMonitor');

const { PAYMENT } = config;
const ERC20_ABI = ['function balanceOf(address) view returns (uint256)'];

let _interval = null;

// ── Balance Checkers ──────────────────────────────────────────────

async function checkEvmNativeBalance(chain, address) {
  const provider = new ethers.JsonRpcProvider(PAYMENT.RPC[chain]);
  const balance = await provider.getBalance(address);
  return ethers.formatEther(balance);
}

async function checkEvmUsdcBalance(chain, address) {
  const provider = new ethers.JsonRpcProvider(PAYMENT.RPC[chain]);
  const contract = new ethers.Contract(PAYMENT.USDC[chain], ERC20_ABI, provider);
  const balance = await contract.balanceOf(address);
  return ethers.formatUnits(balance, 6);
}

async function checkSolNativeBalance(address) {
  const connection = new Connection(PAYMENT.RPC.sol, 'confirmed');
  const pubkey = new PublicKey(address);
  const balance = await connection.getBalance(pubkey);
  return (balance / 1e9).toFixed(9);
}

async function checkSolUsdcBalance(address) {
  const connection = new Connection(PAYMENT.RPC.sol, 'confirmed');
  const pubkey = new PublicKey(address);
  const usdcMint = new PublicKey(PAYMENT.USDC.sol);

  const tokenAccounts = await connection.getTokenAccountsByOwner(pubkey, { mint: usdcMint });
  if (tokenAccounts.value.length === 0) return '0';

  const data = tokenAccounts.value[0].account.data;
  const amount = data.slice(64, 72).readBigUInt64LE(0);
  return (Number(amount) / 1e6).toFixed(6);
}

async function getBalance(payment) {
  const { chain, token, depositAddress } = payment;
  if (chain === 'sol') {
    return token === 'usdc' ? checkSolUsdcBalance(depositAddress) : checkSolNativeBalance(depositAddress);
  }
  return token === 'usdc' ? checkEvmUsdcBalance(chain, depositAddress) : checkEvmNativeBalance(chain, depositAddress);
}

// ── Payment Processing ────────────────────────────────────────────

async function processPayment(payment) {
  try {
    const balance = await getBalance(payment);
    const received = parseFloat(balance);
    const expected = parseFloat(payment.expectedAmount);

    if (received <= 0) {
      if (payment.status === 'pending' && new Date() > payment.expiresAt) {
        await TgPayment.updateOne({ _id: payment._id }, { status: 'expired' });
        log.info('Payment expired', { paymentId: payment.paymentId });

        // Notify user
        try {
          await bot.telegram.sendMessage(
            payment.telegramUserId,
            '❌ Payment expired. No funds were received.\n\nYou can start a new payment from the plan menu.',
            { reply_markup: { inline_keyboard: [[{ text: '💎 My Plan', callback_data: 'plan' }]] } }
          );
        } catch { /* best effort */ }
      }
      return;
    }

    if (received >= expected) {
      // Atomic status transition — prevents double-credit
      const updated = await TgPayment.findOneAndUpdate(
        { _id: payment._id, status: { $in: ['pending', 'partial'] } },
        { status: 'confirmed', receivedAmount: balance, confirmedAt: new Date() },
        { new: true }
      );
      if (!updated) return; // Already confirmed/credited by another cycle

      log.info('Payment confirmed', {
        paymentId: payment.paymentId,
        telegramUserId: payment.telegramUserId,
        received: balance,
        expected: payment.expectedAmount,
      });

      // Activate subscription
      await subscription.creditPayment(updated);

      // Notify user
      try {
        const symbol = payment.tokenSymbol || payment.token.toUpperCase();
        await bot.telegram.sendMessage(
          payment.telegramUserId,
          `✅ *Payment Confirmed!*\n\n${balance} ${symbol} received.\nYour plan has been activated.`,
          {
            parse_mode: 'Markdown',
            reply_markup: { inline_keyboard: [[{ text: '⬅️ Back to Menu', callback_data: 'main_menu' }]] },
          }
        );
      } catch { /* best effort */ }

      // Admin notification
      if (config.ADMIN_TELEGRAM_ID) {
        try {
          await bot.telegram.sendMessage(
            config.ADMIN_TELEGRAM_ID,
            `💰 Payment confirmed!\nUser: ${payment.telegramUserId}\nType: ${payment.type} (${payment.plan || `+${payment.extraAccountCount}`})\nAmount: ${balance} ${payment.tokenSymbol || ''}\nPrice: $${payment.priceUsd}`
          );
        } catch { /* best effort */ }
      }
    } else if (received > 0 && received < expected) {
      // Partial payment
      if (payment.status !== 'partial') {
        await TgPayment.updateOne({ _id: payment._id }, {
          status: 'partial',
          receivedAmount: balance,
        });
        log.info('Partial payment', { paymentId: payment.paymentId, received: balance, expected: payment.expectedAmount });
      }

      // Expired partial — don't credit (underpayment)
      if (new Date() > payment.expiresAt) {
        await TgPayment.updateOne({ _id: payment._id }, { status: 'expired', receivedAmount: balance });
        log.info('Partial payment expired', { paymentId: payment.paymentId, received: balance });

        try {
          await bot.telegram.sendMessage(
            payment.telegramUserId,
            `⚠️ Payment expired. Received ${balance} but expected ${payment.expectedAmount}.\n\nUnderpayments are not processed. Contact @sentinelct for help.`,
            { reply_markup: { inline_keyboard: [[{ text: '💎 My Plan', callback_data: 'plan' }]] } }
          );
        } catch { /* best effort */ }
      }
    }
  } catch (err) {
    log.error('Error checking payment', { paymentId: payment.paymentId, error: err.message });
  }
}

// ── Monitor Cycle ─────────────────────────────────────────────────

async function runCycle() {
  try {
    const payments = await TgPayment.find({
      status: { $in: ['pending', 'partial'] },
    }).lean();

    if (payments.length === 0) return;

    // Process payments concurrently (max 5 at a time to avoid RPC overload)
    const BATCH_SIZE = 5;
    for (let i = 0; i < payments.length; i += BATCH_SIZE) {
      const batch = payments.slice(i, i + BATCH_SIZE);
      await Promise.allSettled(batch.map(p => processPayment(p)));
    }
  } catch (err) {
    log.error('Monitor cycle error', { error: err.message });
  }
}

function start() {
  if (!PAYMENT.SEED_PHRASE) {
    log.warn('PAYMENT_SEED_PHRASE not set — payment monitor disabled');
    return;
  }
  log.info('Payment monitor started', { interval: '15s' });
  runCycle();
  _interval = setInterval(runCycle, PAYMENT.MONITOR_INTERVAL);
}

function stop() {
  if (_interval) {
    clearInterval(_interval);
    _interval = null;
  }
}

module.exports = { start, stop };
