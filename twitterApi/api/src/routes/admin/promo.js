const express = require('express');
const router = express.Router();
const PromoCode = require('../../db/models/PromoCode');
const { successResponse, badRequest, notFound, serverError } = require('../../utils/errors');

const CODE_RE = /^[A-Z0-9]{4,20}$/;

/**
 * Generate a code in format SCT{percent}{3 random alphanumeric uppercase}
 * e.g. SCT99X7K, SCT50A3B, SCT100R4W
 */
function generateCode(discountPercent) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let suffix = '';
  for (let i = 0; i < 3; i++) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `SCT${discountPercent}${suffix}`;
}

// POST /admin/promo/create
router.post('/create', async (req, res) => {
  try {
    let { code, discountPercent, applicablePacks, maxUses, expiresAt } = req.body;

    // Validate discount
    if (!discountPercent || discountPercent < 1 || discountPercent > 100) {
      return badRequest(res, 'discountPercent must be between 1 and 100');
    }
    discountPercent = Math.floor(discountPercent);

    // Validate maxUses
    if (!maxUses || maxUses < 1) {
      return badRequest(res, 'maxUses must be at least 1');
    }

    // Generate or validate code
    if (!code || code.trim() === '') {
      // Auto-generate — retry up to 5 times if collision
      for (let i = 0; i < 5; i++) {
        code = generateCode(discountPercent);
        const exists = await PromoCode.findOne({ code });
        if (!exists) break;
        if (i === 4) return serverError(res, 'Failed to generate unique code');
      }
    } else {
      code = code.toUpperCase().trim();
      if (!CODE_RE.test(code)) {
        return badRequest(res, 'Code must be 4-20 uppercase alphanumeric characters');
      }
      const exists = await PromoCode.findOne({ code });
      if (exists) return badRequest(res, 'Code already exists');
    }

    // Validate applicablePacks
    if (!applicablePacks || !Array.isArray(applicablePacks)) {
      applicablePacks = [];
    }

    // Validate expiresAt
    let expiry = null;
    if (expiresAt) {
      expiry = new Date(expiresAt);
      if (isNaN(expiry.getTime())) return badRequest(res, 'Invalid expiresAt date');
      if (expiry <= new Date()) return badRequest(res, 'expiresAt must be in the future');
    }

    const promo = await PromoCode.create({
      code,
      discountPercent,
      applicablePacks,
      maxUses,
      expiresAt: expiry,
    });

    return successResponse(res, {
      code: promo.code,
      discountPercent: promo.discountPercent,
      applicablePacks: promo.applicablePacks,
      maxUses: promo.maxUses,
      expiresAt: promo.expiresAt,
    });
  } catch (err) {
    return serverError(res);
  }
});

// GET /admin/promo/list
router.get('/list', async (req, res) => {
  try {
    const promos = await PromoCode.find()
      .sort({ createdAt: -1 })
      .select('code discountPercent applicablePacks maxUses currentUses isActive expiresAt createdAt')
      .lean();
    return successResponse(res, promos);
  } catch (err) {
    return serverError(res);
  }
});

// GET /admin/promo/:code
router.get('/:code', async (req, res) => {
  try {
    const promo = await PromoCode.findOne({ code: req.params.code.toUpperCase() })
      .populate('usedBy.userId', 'name email')
      .lean();
    if (!promo) return notFound(res, 'Promo code');
    return successResponse(res, promo);
  } catch (err) {
    return serverError(res);
  }
});

// DELETE /admin/promo/:code
router.delete('/:code', async (req, res) => {
  try {
    const promo = await PromoCode.findOneAndUpdate(
      { code: req.params.code.toUpperCase() },
      { $set: { isActive: false } },
      { new: true },
    );
    if (!promo) return notFound(res, 'Promo code');
    return successResponse(res, { message: `Code ${promo.code} deactivated`, code: promo.code });
  } catch (err) {
    return serverError(res);
  }
});

module.exports = router;
