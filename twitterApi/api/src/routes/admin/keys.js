const express = require('express');
const router = express.Router();
const ApiKey = require('../../db/models/ApiKey');
const User = require('../../db/models/User');
const { generateApiKey } = require('../../utils/helpers');
const { successResponse, badRequest, notFound, serverError } = require('../../utils/errors');
const config = require('../../config');
const { getRateTier } = require('../../config');

/**
 * @swagger
 * /admin/keys:
 *   get:
 *     summary: List all API keys
 *     tags: [Admin]
 *     security: [{ ApiKeyAuth: [] }]
 */
router.get('/', async (req, res) => {
  try {
    // Standalone API keys
    const keys = await ApiKey.find()
      .select('-__v')
      .sort({ createdAt: -1 })
      .lean();
    const masked = keys.map(k => {
      const spent = k.totalSpent || 0;
      const tier = getRateTier(spent);
      return {
        ...k,
        key: k.key.substring(0, 12) + '...',
        totalSpent: spent,
        rateLimit: k.rateLimitOverride || tier.rateLimit,
        burst: tier.burst,
        source: 'api_keys',
      };
    });

    // User-owned keys
    const users = await User.find({ apiKey: { $exists: true, $ne: null } })
      .select('name email apiKey credits plan isActive isSuspended suspendedReason rateLimitOverride totalSpent tierSpentOverride createdAt lastUsedAt')
      .sort({ createdAt: -1 })
      .lean();
    const userKeys = users.map(u => {
      const spent = u.tierSpentOverride || u.totalSpent || 0;
      const tier = getRateTier(spent);
      return {
        _id: u._id,
        key: u.apiKey.substring(0, 12) + '...',
        name: u.name || '',
        ownerEmail: u.email || '',
        credits: u.credits || 0,
        totalSpent: spent,
        rateLimit: u.rateLimitOverride || tier.rateLimit,
        burst: tier.burst,
        rateLimitOverride: u.rateLimitOverride || null,
        isActive: u.isActive !== false,
        isSuspended: u.isSuspended || false,
        suspendedReason: u.suspendedReason || '',
        createdAt: u.createdAt,
        lastUsedAt: u.lastUsedAt,
        source: 'users',
      };
    });

    return successResponse(res, [...userKeys, ...masked]);
  } catch (err) {
    return serverError(res);
  }
});

/**
 * @swagger
 * /admin/keys:
 *   post:
 *     summary: Create new API key
 *     tags: [Admin]
 */
router.post('/', async (req, res) => {
  const { name, ownerEmail, plan = 'free' } = req.body;
  if (!name) return badRequest(res, 'name required');

  try {
    const key = generateApiKey();
    const credits = config.PLAN_CREDITS[plan] || config.PLAN_CREDITS.free;
    const monitorLimit = config.PLAN_MONITOR_LIMITS[plan] || config.PLAN_MONITOR_LIMITS.free;

    const apiKey = await ApiKey.create({
      key,
      name,
      ownerEmail: ownerEmail || '',
      plan,
      credits,
      creditsMonthly: credits,
      creditsUsedThisMonth: 0,
      billingCycleStart: new Date(),
      monitorLimit,
      isActive: true,
    });

    return successResponse(res, {
      id: apiKey._id,
      key, // Only shown once
      name: apiKey.name,
      plan: apiKey.plan,
      credits: apiKey.credits,
      monitorLimit: apiKey.monitorLimit,
      message: 'Save this key — it will not be shown again.',
    });
  } catch (err) {
    return serverError(res);
  }
});

/**
 * @swagger
 * /admin/keys/{id}:
 *   get:
 *     summary: Get key details
 *     tags: [Admin]
 */
router.get('/:id', async (req, res) => {
  try {
    const key = await ApiKey.findById(req.params.id).lean();
    if (!key) return notFound(res, 'API key');
    key.key = key.key.substring(0, 12) + '...';
    return successResponse(res, key);
  } catch (err) {
    return serverError(res);
  }
});

/**
 * @swagger
 * /admin/keys/{id}:
 *   put:
 *     summary: Update key
 *     tags: [Admin]
 */
router.put('/:id', async (req, res) => {
  const { plan, rateLimitOverride, monitorLimit, isActive, isSuspended, suspendedReason, credits } = req.body;

  try {
    const update = {};
    if (plan !== undefined) {
      update.plan = plan;
      update.creditsMonthly = config.PLAN_CREDITS[plan] || config.PLAN_CREDITS.free;
      update.monitorLimit = config.PLAN_MONITOR_LIMITS[plan] || config.PLAN_MONITOR_LIMITS.free;
    }
    if (rateLimitOverride !== undefined) update.rateLimitOverride = rateLimitOverride;
    if (monitorLimit !== undefined) update.monitorLimit = monitorLimit;
    if (isActive !== undefined) update.isActive = isActive;
    if (isSuspended !== undefined) update.isSuspended = isSuspended;
    if (suspendedReason !== undefined) update.suspendedReason = suspendedReason;
    if (credits !== undefined) update.credits = credits;

    const key = await ApiKey.findByIdAndUpdate(req.params.id, { $set: update }, { new: true });
    if (!key) return notFound(res, 'API key');
    return successResponse(res, { message: 'Key updated', id: key._id });
  } catch (err) {
    return serverError(res);
  }
});

/**
 * @swagger
 * /admin/keys/{id}:
 *   delete:
 *     summary: Revoke key
 *     tags: [Admin]
 */
router.delete('/:id', async (req, res) => {
  try {
    const key = await ApiKey.findByIdAndUpdate(
      req.params.id,
      { $set: { isActive: false, isSuspended: true, suspendedReason: 'Revoked by admin' } },
      { new: true },
    );
    if (!key) return notFound(res, 'API key');
    return successResponse(res, { message: 'Key revoked' });
  } catch (err) {
    return serverError(res);
  }
});

module.exports = router;
