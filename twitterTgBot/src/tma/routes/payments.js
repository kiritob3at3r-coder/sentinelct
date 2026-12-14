const { Router } = require('express');
const TgUser = require('../../models/TgUser');
const TgPayment = require('../../models/TgPayment');
const TgPromoCode = require('../../models/TgPromoCode');
const config = require('../../config');
const { createPayment } = require('../../payments/crypto');
const log = require('../../utils/logger')('TMA:Payments');

const router = Router();

// POST /tgbot/api/payment/create
router.post('/create', async (req, res) => {
  try {
    const { type, plan, extraCount, chain, token, promoCode } = req.body;
    const user = await TgUser.findOne({ telegramId: req.tgUser.id });
    if (!user) return res.status(404).json({ error: 'User not found' });

    let priceUsd, discountPercent = 0;
    if (type === 'subscription' || type === 'upgrade') {
      const planConfig = config.PLANS[plan];
      if (!planConfig) return res.status(400).json({ error: 'Invalid plan' });
      priceUsd = planConfig.price;
    } else if (type === 'extra_pack') {
      const pack = config.EXTRA_PACKS.find(p => p.count === extraCount);
      if (!pack) return res.status(400).json({ error: 'Invalid pack' });
      priceUsd = pack.price;
    } else {
      return res.status(400).json({ error: 'Invalid type' });
    }

    // Apply promo code
    if (promoCode) {
      const promo = await TgPromoCode.findOne({ code: promoCode.toUpperCase(), isActive: true });
      if (promo && (!promo.expiresAt || promo.expiresAt > new Date())) {
        if (!promo.maxUses || promo.currentUses < promo.maxUses) {
          const alreadyUsed = promo.usedBy.some(u => u.telegramUserId === req.tgUser.id);
          if (!alreadyUsed) {
            discountPercent = promo.discountPercent;
            priceUsd = Math.max(0, priceUsd * (1 - discountPercent / 100));
          }
        }
      }
    }

    if (priceUsd <= 0) return res.status(400).json({ error: 'Invalid price' });

    const tokenType = token === 'usdc' ? 'usdc' : 'native';
    const payment = await createPayment({
      telegramUserId: req.tgUser.id,
      type,
      plan: plan || null,
      extraAccountCount: extraCount || null,
      priceUsd,
      chain,
      tokenType,
      promoCode: promoCode || null,
      discountPercent,
    });

    res.json({
      paymentId: payment.paymentId,
      depositAddress: payment.depositAddress,
      expectedAmount: payment.expectedAmount,
      tokenSymbol: payment.tokenSymbol,
      chain: payment.chain,
      priceUsd: payment.priceUsd,
      expiresAt: payment.expiresAt,
    });
  } catch (err) {
    log.error('POST payment/create error', { error: err.message });
    res.status(500).json({ error: 'Payment creation failed' });
  }
});

// GET /tgbot/api/payment/status/:id
router.get('/status/:id', async (req, res) => {
  try {
    const payment = await TgPayment.findOne({
      paymentId: req.params.id,
      telegramUserId: req.tgUser.id,
    });
    if (!payment) return res.status(404).json({ error: 'Payment not found' });
    res.json({ payment });
  } catch (err) {
    log.error('GET payment/status error', { error: err.message });
    res.status(500).json({ error: 'Internal error' });
  }
});

// GET /tgbot/api/payment/history
router.get('/history', async (req, res) => {
  try {
    const payments = await TgPayment.find({ telegramUserId: req.tgUser.id })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    res.json({ payments });
  } catch (err) {
    log.error('GET payment/history error', { error: err.message });
    res.status(500).json({ error: 'Internal error' });
  }
});

// POST /tgbot/api/promo/apply
router.post('/promo/apply', async (req, res) => {
  try {
    const { code, plan } = req.body;
    if (!code) return res.status(400).json({ error: 'Code required' });

    const promo = await TgPromoCode.findOne({ code: code.toUpperCase(), isActive: true });
    if (!promo || (promo.expiresAt && promo.expiresAt < new Date())) {
      return res.json({ valid: false });
    }
    if (promo.maxUses && promo.currentUses >= promo.maxUses) {
      return res.json({ valid: false });
    }
    if (promo.applicablePlans.length > 0 && !promo.applicablePlans.includes(plan)) {
      return res.json({ valid: false });
    }
    const alreadyUsed = promo.usedBy.some(u => u.telegramUserId === req.tgUser.id);
    if (alreadyUsed) return res.json({ valid: false });

    const planConfig = config.PLANS[plan];
    const originalPrice = planConfig ? planConfig.price : 0;
    const finalPrice = Math.max(0, originalPrice * (1 - promo.discountPercent / 100));

    res.json({
      valid: true,
      discountPercent: promo.discountPercent,
      originalPrice,
      finalPrice,
      savings: originalPrice - finalPrice,
    });
  } catch (err) {
    log.error('POST promo/apply error', { error: err.message });
    res.status(500).json({ error: 'Internal error' });
  }
});

module.exports = router;
