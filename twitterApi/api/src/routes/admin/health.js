const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const { successResponse, serverError } = require('../../utils/errors');

/**
 * @swagger
 * /admin/health:
 *   get:
 *     summary: System health check
 *     tags: [Admin]
 */
router.get('/', async (req, res) => {
  try {
    const db = mongoose.connection.db;

    const [
      accountCount,
      activeAccounts,
      listCount,
      monitorCount,
      tweetCount,
      pendingRequests,
    ] = await Promise.all([
      db.collection('twitter_accounts').countDocuments(),
      db.collection('twitter_accounts').countDocuments({ status: 'active' }),
      db.collection('twitter_lists').countDocuments({ isActive: true }),
      db.collection('monitor_accounts').countDocuments({ isActive: true }),
      db.collection('tweets').estimatedDocumentCount(),
      db.collection('scrape_requests').countDocuments({ status: 'pending' }),
    ]);

    const redis = req.app.locals.redis;
    const redisOk = redis ? 'connected' : 'disconnected';

    // Fetch health score from Redis (set by Python scraper)
    let healthScore = 100;
    if (redis) {
      try {
        const score = await redis.get('twapi:health_score');
        if (score !== null) healthScore = parseInt(score, 10);
      } catch (_) {}
    }

    // Suspended accounts count
    const suspendedAccounts = await db.collection('twitter_accounts').countDocuments({ status: 'suspended' });

    return successResponse(res, {
      status: healthScore >= 50 ? 'healthy' : (healthScore >= 25 ? 'degraded' : 'critical'),
      healthScore,
      mongodb: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
      redis: redisOk,
      accounts: { total: accountCount, active: activeAccounts, suspended: suspendedAccounts },
      lists: listCount,
      monitoredAccounts: monitorCount,
      tweetsStored: tweetCount,
      pendingScrapeRequests: pendingRequests,
      uptime: Math.floor(process.uptime()),
    });
  } catch (err) {
    return serverError(res);
  }
});

/**
 * @swagger
 * /admin/accounts:
 *   get:
 *     summary: Twitter account pool status
 *     tags: [Admin]
 */
router.get('/accounts', async (req, res) => {
  try {
    const db = mongoose.connection.db;
    const accounts = await db.collection('twitter_accounts').find(
      {},
      { projection: { ct0: 0, authToken: 0, password: 0, email: 0 } },
    ).toArray();

    return successResponse(res, accounts);
  } catch (err) {
    return serverError(res);
  }
});

module.exports = router;
