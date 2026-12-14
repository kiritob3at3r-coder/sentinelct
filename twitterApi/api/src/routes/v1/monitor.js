const express = require('express');
const router = express.Router();
const { adminAuth } = require('../../middleware/auth');
const MonitorAccount = require('../../db/models/MonitorAccount');
const { successResponse, badRequest, serverError } = require('../../utils/errors');

// All monitor routes require admin key
router.use(adminAuth);

/**
 * @swagger
 * /v1/monitor/add:
 *   post:
 *     summary: Add account to real-time monitoring
 *     tags: [Monitor]
 *     security: [{ ApiKeyAuth: [] }]
 */
router.post('/add', async (req, res) => {
  const { username, listType = 'standard' } = req.body;
  if (!username) return badRequest(res, 'username required');

  try {
    const { requestScrape } = require('../../services/scrapeRequestService');

    // Send a scrape request so the Python scraper resolves the user,
    // adds them to a Twitter List, and stores the monitor_accounts doc
    const result = await requestScrape('monitor_add', {
      username: username.toLowerCase(),
      listType,
      source: 'admin',
    }, req.app.locals.redis);

    // Ensure source is set to 'admin' (upgrade if was 'stream')
    await MonitorAccount.updateOne(
      { username: username.toLowerCase() },
      { $set: { source: 'admin' } },
    );

    return successResponse(res, {
      message: `@${username} added to monitoring (${listType})`,
      username: username.toLowerCase(),
      listType,
      ...result,
    });
  } catch (err) {
    // If scraper times out, fall back to just saving the doc
    await MonitorAccount.updateOne(
      { username: username.toLowerCase() },
      {
        $set: {
          username: username.toLowerCase(),
          listType,
          isActive: true,
          source: 'admin',
        },
        $setOnInsert: {
          subscribers: [],
          subscriberCount: 0,
          createdAt: new Date(),
        },
      },
      { upsert: true },
    );
    return successResponse(res, {
      message: `@${username} queued for monitoring (${listType})`,
      username: username.toLowerCase(),
      listType,
    });
  }
});

/**
 * @swagger
 * /v1/monitor/remove:
 *   post:
 *     summary: Remove account from monitoring
 *     tags: [Monitor]
 *     security: [{ ApiKeyAuth: [] }]
 */
router.post('/remove', async (req, res) => {
  const { username } = req.body;
  if (!username) return badRequest(res, 'username required');

  try {
    const { requestScrape } = require('../../services/scrapeRequestService');
    await requestScrape('monitor_remove', {
      username: username.toLowerCase(),
    }, req.app.locals.redis);
    return successResponse(res, { message: `@${username} removed from monitoring` });
  } catch (err) {
    // Fallback: just mark inactive
    await MonitorAccount.updateOne(
      { username: username.toLowerCase() },
      { $set: { isActive: false } },
    );
    return successResponse(res, { message: `@${username} removed from monitoring` });
  }
});

/**
 * @swagger
 * /v1/monitor/list:
 *   get:
 *     summary: List all monitored accounts
 *     tags: [Monitor]
 *     security: [{ ApiKeyAuth: [] }]
 */
router.get('/list', async (req, res) => {
  try {
    const accounts = await MonitorAccount.find({ isActive: true })
      .select('-_id username twitterId displayName followerCount listId listType subscriberCount source')
      .lean();
    return successResponse(res, accounts);
  } catch (err) {
    return serverError(res);
  }
});

module.exports = router;
