const express = require('express');
const router = express.Router();
const CreditPack = require('../../db/models/CreditPack');
const packService = require('../../services/packService');
const { successResponse, badRequest, notFound, serverError } = require('../../utils/errors');

// GET /admin/dashboard/packs — list all packs (including inactive)
router.get('/', async (req, res) => {
  try {
    const packs = await packService.getAllPacks();
    return successResponse(res, packs);
  } catch (err) {
    return serverError(res);
  }
});

// POST /admin/dashboard/packs — create pack
router.post('/', async (req, res) => {
  try {
    const { packId, price, credits, label, popular, isActive, sortOrder } = req.body;

    if (!packId || price == null || credits == null || !label) {
      return badRequest(res, 'packId, price, credits, and label are required');
    }

    const exists = await CreditPack.findOne({ packId });
    if (exists) return badRequest(res, 'Pack ID already exists');

    const pack = await CreditPack.create({
      packId,
      price,
      credits,
      label,
      popular: popular || false,
      isActive: isActive !== false,
      sortOrder: sortOrder || 0,
    });

    packService.invalidateCache();
    return successResponse(res, pack.toObject());
  } catch (err) {
    return serverError(res);
  }
});

// PUT /admin/dashboard/packs/:packId — update pack
router.put('/:packId', async (req, res) => {
  try {
    const { price, credits, label, popular, isActive, sortOrder } = req.body;
    const update = {};

    if (price != null) update.price = price;
    if (credits != null) update.credits = credits;
    if (label != null) update.label = label;
    if (popular != null) update.popular = popular;
    if (isActive != null) update.isActive = isActive;
    if (sortOrder != null) update.sortOrder = sortOrder;

    const pack = await CreditPack.findOneAndUpdate(
      { packId: req.params.packId },
      { $set: update },
      { new: true },
    );

    if (!pack) return notFound(res, 'Credit pack');

    packService.invalidateCache();
    return successResponse(res, pack.toObject());
  } catch (err) {
    return serverError(res);
  }
});

// DELETE /admin/dashboard/packs/:packId — soft-delete (set isActive: false)
router.delete('/:packId', async (req, res) => {
  try {
    const pack = await CreditPack.findOneAndUpdate(
      { packId: req.params.packId },
      { $set: { isActive: false } },
      { new: true },
    );

    if (!pack) return notFound(res, 'Credit pack');

    packService.invalidateCache();
    return successResponse(res, { message: `Pack ${pack.packId} deactivated`, packId: pack.packId });
  } catch (err) {
    return serverError(res);
  }
});

module.exports = router;
