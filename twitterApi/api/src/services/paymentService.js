const config = require('../config');
const log = require('../utils/logger');
const Payment = require('../db/models/Payment');
const PromoCode = require('../db/models/PromoCode');
const User = require('../db/models/User');
const walletService = require('./walletService');
const priceService = require('./priceService');
const packService = require('./packService');

const { PAYMENT } = config;

let _redis = null;

function init(redis) {
  _redis = redis;
}

/**
 * Validate a promo code server-side for a given pack and user.
 * Returns the promo doc if valid, throws on invalid.
 */
async function _validatePromoCode(code, pack, userId) {
  const promo = await PromoCode.findOne({ code: code.toUpperCase() });
  if (!promo || !promo.isActive) throw new Error('Code not valid');
  if (promo.expiresAt && new Date() > promo.expiresAt) throw new Error('Code expired');
  if (promo.currentUses >= promo.maxUses) throw new Error('Code fully redeemed');

  // Check applicable packs
  const priceLabel = `$${pack.price}`;
  if (promo.applicablePacks.length > 0 && !promo.applicablePacks.includes(priceLabel)) {
    throw new Error('Code not valid for this pack');
  }

  // Check per-user usage
  const alreadyUsed = promo.usedBy.some(u => u.userId.toString() === userId.toString());
  if (alreadyUsed) throw new Error('Already used by this account');

  return promo;
}

/**
 * Record promo usage after payment is confirmed.
 */
async function recordPromoUsage(promoCode, userId, packId, originalPrice, finalPrice) {
  if (!promoCode) return;

  try {
    await PromoCode.updateOne(
      { code: promoCode.toUpperCase() },
      {
        $inc: { currentUses: 1 },
        $push: {
          usedBy: {
            userId,
            usedAt: new Date(),
            packId,
            originalPrice,
            finalPrice,
          },
        },
      },
    );
  } catch (err) {
    log.error('[Payment] Failed to record promo usage', { code: promoCode, error: err.message });
  }
}

/**
 * Create a new payment request.
 * If promoCode is provided, validates and applies discount.
 * If discount is 100%, credits are granted immediately (no crypto payment needed).
 */
async function createPayment(userId, packId, chain, token, promoCode) {
  // Validate pack
  const pack = await packService.findByPackId(packId);
  if (!pack) throw new Error('Invalid pack');

  // Validate chain
  if (!PAYMENT.CHAINS[chain]) throw new Error('Invalid chain');

  // Validate token for chain
  const supported = PAYMENT.SUPPORTED_TOKENS[chain];
  if (!supported || !supported.includes(token)) {
    throw new Error(`Token "${token}" not supported on ${chain}`);
  }

  // Rate limit: max 5 creates per hour per user
  if (_redis) {
    const rateKey = `${config.REDIS_PREFIX}pay_rate:${userId}`;
    const count = await _redis.incr(rateKey);
    if (count === 1) await _redis.expire(rateKey, 3600);
    if (count > 5) throw new Error('Too many payment requests. Try again later.');
  }

  // Validate and apply promo code
  let promo = null;
  let discountPercent = 0;
  let finalPriceUsd = pack.price;

  if (promoCode) {
    promo = await _validatePromoCode(promoCode, pack, userId);
    discountPercent = promo.discountPercent;
    const savings = +(pack.price * discountPercent / 100).toFixed(2);
    finalPriceUsd = +(pack.price - savings).toFixed(2);
  }

  // 100% discount — grant credits immediately, no crypto payment needed
  if (finalPriceUsd <= 0) {
    // Grant credits and increment lifetime spending
    await User.updateOne(
      { _id: userId },
      { $inc: { credits: pack.credits, totalSpent: pack.price } },
    );

    // Invalidate Redis credit cache
    if (_redis) {
      await _redis.del(`${config.REDIS_PREFIX}credits:${userId}`);
    }

    // Record promo usage
    await recordPromoUsage(promoCode, userId, packId, pack.price, 0);

    // Create a confirmed payment record for history
    const payment = await Payment.create({
      userId,
      packId,
      priceUsd: pack.price,
      credits: pack.credits,
      chain,
      token,
      tokenSymbol: 'N/A',
      expectedAmount: '0',
      receivedAmount: '0',
      tokenPriceUsd: 0,
      depositAddress: 'promo_100',
      hdIndex: 0,
      status: 'confirmed',
      confirmedAt: new Date(),
      creditsGranted: pack.credits,
      expiresAt: new Date(Date.now() + PAYMENT.EXPIRY_MS),
      promoCode: promoCode.toUpperCase(),
      discountPercent,
      originalPriceUsd: pack.price,
      finalPriceUsd: 0,
    });

    log.info('[Payment] 100% promo — credits granted instantly', {
      paymentId: payment._id,
      userId,
      packId,
      promoCode,
      credits: pack.credits,
    });

    return {
      paymentId: payment._id,
      depositAddress: null,
      expectedAmount: '0',
      tokenSymbol: 'N/A',
      chain,
      token,
      priceUsd: pack.price,
      finalPriceUsd: 0,
      discountPercent,
      credits: pack.credits,
      status: 'confirmed',
      promoApplied: true,
    };
  }

  // Calculate crypto amount based on discounted price
  const { amount, tokenPrice, symbol } = await priceService.calculateCryptoAmount(
    finalPriceUsd, chain, token,
  );

  // Derive deposit address
  const chainMeta = PAYMENT.CHAINS[chain];
  const chainType = chainMeta.type === 'sol' ? 'sol' : 'evm';
  const hdIndex = await walletService.getNextIndex(chainType);

  let depositAddress;
  if (chainType === 'evm') {
    depositAddress = walletService.deriveEvmAddress(hdIndex);
  } else {
    depositAddress = walletService.deriveSolAddress(hdIndex);
  }

  // Create payment record
  const paymentDoc = {
    userId,
    packId,
    priceUsd: pack.price,
    credits: pack.credits,
    chain,
    token,
    tokenSymbol: symbol,
    expectedAmount: amount,
    tokenPriceUsd: tokenPrice,
    depositAddress,
    hdIndex,
    status: 'pending',
    expiresAt: new Date(Date.now() + PAYMENT.EXPIRY_MS),
  };

  // Add promo fields if applicable
  if (promo) {
    paymentDoc.promoCode = promoCode.toUpperCase();
    paymentDoc.discountPercent = discountPercent;
    paymentDoc.originalPriceUsd = pack.price;
    paymentDoc.finalPriceUsd = finalPriceUsd;
  }

  const payment = await Payment.create(paymentDoc);

  log.info('[Payment] Created', {
    paymentId: payment._id,
    userId,
    packId,
    chain,
    token,
    amount,
    address: depositAddress,
    promoCode: promoCode || null,
    discountPercent,
    finalPriceUsd,
  });

  const result = {
    paymentId: payment._id,
    depositAddress,
    expectedAmount: amount,
    tokenSymbol: symbol,
    chain,
    token,
    priceUsd: pack.price,
    credits: pack.credits,
    expiresAt: payment.expiresAt,
  };

  if (promo) {
    result.finalPriceUsd = finalPriceUsd;
    result.discountPercent = discountPercent;
    result.promoApplied = true;
  }

  return result;
}

/**
 * Get payment status (with userId guard).
 */
async function getPaymentStatus(paymentId, userId) {
  const payment = await Payment.findOne({ _id: paymentId, userId }).lean();
  if (!payment) return null;
  return payment;
}

/**
 * Get user's payment history.
 */
async function getUserPayments(userId) {
  return Payment.find({ userId })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();
}

module.exports = { init, createPayment, getPaymentStatus, getUserPayments, recordPromoUsage };
