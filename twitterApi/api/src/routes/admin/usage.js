const express = require('express');
const router = express.Router();
const UsageLog = require('../../db/models/UsageLog');
const ApiKey = require('../../db/models/ApiKey');
const { successResponse, serverError } = require('../../utils/errors');

/**
 * @swagger
 * /admin/usage:
 *   get:
 *     summary: Aggregate usage stats
 *     tags: [Admin]
 */
router.get('/', async (req, res) => {
  try {
    const now = new Date();
    const dayAgo = new Date(now - 86400000);
    const hourAgo = new Date(now - 3600000);

    const [totalKeys, activeKeys, totalCreditsUsed, requestsToday, requestsLastHour] = await Promise.all([
      ApiKey.countDocuments(),
      ApiKey.countDocuments({ isActive: true, isSuspended: false }),
      ApiKey.aggregate([{ $group: { _id: null, total: { $sum: '$creditsUsedThisMonth' } } }]),
      UsageLog.countDocuments({ createdAt: { $gte: dayAgo } }),
      UsageLog.countDocuments({ createdAt: { $gte: hourAgo } }),
    ]);

    return successResponse(res, {
      totalKeys,
      activeKeys,
      totalCreditsUsedThisMonth: totalCreditsUsed[0]?.total || 0,
      requestsToday,
      requestsLastHour,
    });
  } catch (err) {
    return serverError(res);
  }
});

/**
 * @swagger
 * /admin/usage/{keyId}:
 *   get:
 *     summary: Usage for specific key
 *     tags: [Admin]
 */
router.get('/:keyId', async (req, res) => {
  try {
    const logs = await UsageLog.find({ apiKeyId: req.params.keyId })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    const key = await ApiKey.findById(req.params.keyId).lean();

    return successResponse(res, {
      key: key ? { name: key.name, plan: key.plan, credits: key.credits, creditsUsedThisMonth: key.creditsUsedThisMonth } : null,
      recentRequests: logs,
    });
  } catch (err) {
    return serverError(res);
  }
});

module.exports = router;
