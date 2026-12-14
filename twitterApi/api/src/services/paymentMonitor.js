const { ethers } = require('ethers');
const { Connection, PublicKey } = require('@solana/web3.js');
const config = require('../config');
const log = require('../utils/logger');
const Payment = require('../db/models/Payment');
const User = require('../db/models/User');
const { recordPromoUsage } = require('./paymentService');
const { sendPaymentConfirmation } = require('../utils/email');
const packService = require('./packService');

const { PAYMENT } = config;

// Minimal ERC-20 ABI for balanceOf
const ERC20_ABI = ['function balanceOf(address) view returns (uint256)'];

let _interval = null;
let _redis = null;

function init(redis) {
  _redis = redis;
}

/**
 * Send Telegram alert (reuses pattern from abuse.js).
 */
function _sendTelegramAlert(message) {
  if (!config.TELEGRAM_BOT_TOKEN || !config.TELEGRAM_ADMIN_CHAT_ID) return;
  const url = `https://api.telegram.org/bot${config.TELEGRAM_BOT_TOKEN}/sendMessage`;
  fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: config.TELEGRAM_ADMIN_CHAT_ID,
      text: `💰 SentinelCT Payment\n\n${message}`,
    }),
  }).catch(() => {});
}

/**
 * Check EVM native balance for an address.
 */
async function checkEvmNativeBalance(chain, address) {
  const provider = new ethers.JsonRpcProvider(PAYMENT.RPC[chain]);
  const balance = await provider.getBalance(address);
  return ethers.formatEther(balance);
}

/**
 * Check EVM USDC balance for an address (6 decimals).
 */
async function checkEvmUsdcBalance(chain, address) {
  const provider = new ethers.JsonRpcProvider(PAYMENT.RPC[chain]);
  const contract = new ethers.Contract(PAYMENT.USDC[chain], ERC20_ABI, provider);
  const balance = await contract.balanceOf(address);
  return ethers.formatUnits(balance, 6);
}

/**
 * Check SOL native balance.
 */
async function checkSolNativeBalance(address) {
  const connection = new Connection(PAYMENT.RPC.sol, 'confirmed');
  const pubkey = new PublicKey(address);
  const balance = await connection.getBalance(pubkey);
  return (balance / 1e9).toFixed(9); // lamports to SOL
}

/**
 * Check SOL USDC balance (SPL token).
 */
async function checkSolUsdcBalance(address) {
  const connection = new Connection(PAYMENT.RPC.sol, 'confirmed');
  const pubkey = new PublicKey(address);
  const usdcMint = new PublicKey(PAYMENT.USDC.sol);

  const tokenAccounts = await connection.getTokenAccountsByOwner(pubkey, {
    mint: usdcMint,
  });

  if (tokenAccounts.value.length === 0) return '0';

  // Parse the account data to get the amount
  const accountInfo = tokenAccounts.value[0].account;
  const data = accountInfo.data;
  // Token account data: first 32 bytes mint, next 32 owner, then 8 bytes amount (little-endian u64)
  const amountBuffer = data.slice(64, 72);
  const amount = amountBuffer.readBigUInt64LE(0);
  return (Number(amount) / 1e6).toFixed(6);
}

/**
 * Get balance for a payment based on chain and token.
 */
async function getBalance(payment) {
  const { chain, token, depositAddress } = payment;

  if (chain === 'sol') {
    if (token === 'usdc') return checkSolUsdcBalance(depositAddress);
    return checkSolNativeBalance(depositAddress);
  }

  // EVM chains
  if (token === 'usdc') return checkEvmUsdcBalance(chain, depositAddress);
  return checkEvmNativeBalance(chain, depositAddress);
}

/**
 * Process a single payment — check balance and update status.
 */
async function processPayment(payment) {
  try {
    const balance = await getBalance(payment);
    const received = parseFloat(balance);
    const expected = parseFloat(payment.expectedAmount);

    if (received <= 0) {
      // Check expiry
      if (payment.status === 'pending' && new Date() > payment.expiresAt) {
        await Payment.updateOne({ _id: payment._id }, { status: 'expired' });
        log.info('[PaymentMonitor] Payment expired', { paymentId: payment._id });
      }
      return;
    }

    if (received >= expected) {
      // Full payment received — calculate credits (proportional for overpay)
      const ratio = received / expected;
      const creditsToGrant = Math.floor(payment.credits * ratio);

      await Payment.updateOne({ _id: payment._id }, {
        status: 'confirmed',
        receivedAmount: balance,
        confirmedAt: new Date(),
        creditsGranted: creditsToGrant,
      });

      // Add credits and increment lifetime spending
      await User.updateOne(
        { _id: payment.userId },
        { $inc: { credits: creditsToGrant, totalSpent: payment.priceUsd } },
      );

      // Invalidate Redis credit caches
      if (_redis) {
        const user = await User.findById(payment.userId).lean();
        if (user) {
          // Invalidate user credits cache
          await _redis.del(`${config.REDIS_PREFIX}credits:${payment.userId}`);
          // Also invalidate API key credits cache if user has an apiKey
          if (user.apiKeyHash) {
            await _redis.del(`${config.REDIS_PREFIX}credits:${user._id}`);
          }
        }
      }

      // Record promo usage if applicable
      if (payment.promoCode) {
        await recordPromoUsage(
          payment.promoCode, payment.userId, payment.packId,
          payment.originalPriceUsd || payment.priceUsd, payment.finalPriceUsd || payment.priceUsd,
        );
      }

      log.info('[PaymentMonitor] Payment confirmed', {
        paymentId: payment._id,
        userId: payment.userId,
        received: balance,
        expected: payment.expectedAmount,
        creditsGranted: creditsToGrant,
      });

      // Telegram alert
      const pack = await packService.findByPackId(payment.packId);
      _sendTelegramAlert(
        `Payment confirmed!\n` +
        `Pack: ${pack?.label || payment.packId} ($${payment.priceUsd})\n` +
        `Chain: ${payment.chain.toUpperCase()} ${payment.tokenSymbol}\n` +
        `Amount: ${balance} ${payment.tokenSymbol}\n` +
        `Credits: ${creditsToGrant.toLocaleString()}\n` +
        `User: ${payment.userId}`,
      );

      // Send payment confirmation email
      const payUser = await User.findById(payment.userId).lean();
      if (payUser) {
        sendPaymentConfirmation(payUser, {
          ...payment,
          receivedAmount: balance,
          creditsGranted: creditsToGrant,
        }).catch(() => {});
      }
    } else if (received > 0 && received < expected) {
      // Partial payment
      if (payment.status !== 'partial') {
        await Payment.updateOne({ _id: payment._id }, {
          status: 'partial',
          receivedAmount: balance,
        });
        log.info('[PaymentMonitor] Partial payment', {
          paymentId: payment._id,
          received: balance,
          expected: payment.expectedAmount,
        });
      }

      // Even partial payments expire
      if (new Date() > payment.expiresAt) {
        // Confirm partial — grant proportional credits
        const ratio = received / expected;
        const creditsToGrant = Math.floor(payment.credits * ratio);

        await Payment.updateOne({ _id: payment._id }, {
          status: 'confirmed',
          receivedAmount: balance,
          confirmedAt: new Date(),
          creditsGranted: creditsToGrant,
        });

        await User.updateOne(
          { _id: payment.userId },
          { $inc: { credits: creditsToGrant, totalSpent: payment.priceUsd } },
        );

        if (_redis) {
          await _redis.del(`${config.REDIS_PREFIX}credits:${payment.userId}`);
        }

        // Record promo usage for partial payment
        if (payment.promoCode) {
          await recordPromoUsage(
            payment.promoCode, payment.userId, payment.packId,
            payment.originalPriceUsd || payment.priceUsd, payment.finalPriceUsd || payment.priceUsd,
          );
        }

        log.info('[PaymentMonitor] Partial payment confirmed on expiry', {
          paymentId: payment._id,
          creditsGranted: creditsToGrant,
        });

        // Send payment confirmation email for partial
        const partialUser = await User.findById(payment.userId).lean();
        if (partialUser) {
          sendPaymentConfirmation(partialUser, {
            ...payment,
            receivedAmount: balance,
            creditsGranted: creditsToGrant,
          }).catch(() => {});
        }
      }
    }
  } catch (err) {
    log.error('[PaymentMonitor] Error checking payment', {
      paymentId: payment._id,
      chain: payment.chain,
      message: err.message,
    });
  }
}

/**
 * Run one monitoring cycle — check all pending/partial payments.
 */
async function runCycle() {
  try {
    const payments = await Payment.find({
      status: { $in: ['pending', 'partial'] },
    }).lean();

    if (payments.length === 0) return;

    log.info('[PaymentMonitor] Checking payments', { count: payments.length });

    // Process all payments (grouped implicitly by sequential processing
    // to avoid hammering RPCs with too many concurrent requests)
    for (const payment of payments) {
      await processPayment(payment);
    }
  } catch (err) {
    log.error('[PaymentMonitor] Cycle error', { message: err.message });
  }
}

/**
 * Start the payment monitor background worker.
 */
function start(redis) {
  init(redis);
  log.info('[PaymentMonitor] Starting (interval: 15s)');
  // Run immediately, then every 15s
  runCycle();
  _interval = setInterval(runCycle, PAYMENT.MONITOR_INTERVAL);
}

/**
 * Stop the payment monitor.
 */
function stop() {
  if (_interval) {
    clearInterval(_interval);
    _interval = null;
    log.info('[PaymentMonitor] Stopped');
  }
}

module.exports = { start, stop };
