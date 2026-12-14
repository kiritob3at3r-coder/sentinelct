const express = require('express');
const router = express.Router();
const { jwtAuth } = require('./auth');
const paymentService = require('../services/paymentService');
const packService = require('../services/packService');
const PromoCode = require('../db/models/PromoCode');
const config = require('../config');
const { successResponse, badRequest, serverError, notFound } = require('../utils/errors');
const log = require('../utils/logger');

/**
 * Validate a promo code for a given pack price string (e.g. "$4.99").
 * Returns { valid, promo, reason } — promo is the doc if valid.
 */
async function validatePromo(code, packPriceLabel, userId) {
  const promo = await PromoCode.findOne({ code: code.toUpperCase() });
  if (!promo) return { valid: false, reason: 'Code not valid' };
  if (!promo.isActive) return { valid: false, reason: 'Code not valid' };
  if (promo.expiresAt && new Date() > promo.expiresAt) return { valid: false, reason: 'Code expired' };
  if (promo.currentUses >= promo.maxUses) return { valid: false, reason: 'Code fully redeemed' };

  // Check applicable packs (empty = all)
  if (promo.applicablePacks.length > 0 && !promo.applicablePacks.includes(packPriceLabel)) {
    return { valid: false, reason: 'Code not valid for this pack' };
  }

  // Check if user already used this code
  if (userId) {
    const alreadyUsed = promo.usedBy.some(u => u.userId.toString() === userId.toString());
    if (alreadyUsed) return { valid: false, reason: 'Already used by this account' };
  }

  return { valid: true, promo };
}

// POST /auth/payment/apply-promo
router.post('/apply-promo', jwtAuth, async (req, res) => {
  const { code, pack } = req.body;

  if (!code || !pack) {
    return badRequest(res, 'code and pack are required');
  }

  try {
    // Find the pack by price label (e.g. "$4.99") or packId (e.g. "pack_1")
    const activePacks = await packService.getActivePacks();
    let packObj = activePacks.find(p => `$${p.price}` === pack || p.packId === pack);
    if (!packObj) return badRequest(res, 'Invalid pack');

    const priceLabel = `$${packObj.price}`;
    const result = await validatePromo(code, priceLabel, req.userId);

    if (!result.valid) {
      return successResponse(res, { valid: false, reason: result.reason });
    }

    const discount = result.promo.discountPercent;
    const originalPrice = packObj.price;
    const savings = +(originalPrice * discount / 100).toFixed(2);
    const finalPrice = +(originalPrice - savings).toFixed(2);

    return successResponse(res, {
      valid: true,
      discountPercent: discount,
      originalPrice,
      finalPrice,
      savings,
    });
  } catch (err) {
    log.error('[PaymentRoute] apply-promo error', { message: err.message });
    return serverError(res);
  }
});

// POST /auth/payment/create
router.post('/create', jwtAuth, async (req, res) => {
  const { packId, chain, token, promoCode } = req.body;

  if (!packId || !chain || !token) {
    return badRequest(res, 'packId, chain, and token are required');
  }

  try {
    const result = await paymentService.createPayment(req.userId, packId, chain, token, promoCode || null);
    return successResponse(res, result);
  } catch (err) {
    log.error('[PaymentRoute] Create error', { message: err.message, userId: req.userId });
    if (err.message.includes('Invalid') || err.message.includes('not supported') || err.message.includes('Too many') || err.message.includes('promo') || err.message.includes('Code') || err.message.includes('Already')) {
      return badRequest(res, err.message);
    }
    return serverError(res);
  }
});

// GET /auth/payment/status/:paymentId
router.get('/status/:paymentId', jwtAuth, async (req, res) => {
  try {
    const payment = await paymentService.getPaymentStatus(req.params.paymentId, req.userId);
    if (!payment) return notFound(res, 'Payment');
    return successResponse(res, payment);
  } catch (err) {
    log.error('[PaymentRoute] Status error', { message: err.message });
    return serverError(res);
  }
});

// GET /auth/payment/history
router.get('/history', jwtAuth, async (req, res) => {
  try {
    const payments = await paymentService.getUserPayments(req.userId);
    return successResponse(res, payments);
  } catch (err) {
    log.error('[PaymentRoute] History error', { message: err.message });
    return serverError(res);
  }
});

module.exports = router;
