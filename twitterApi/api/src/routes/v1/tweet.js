const express = require('express');
const router = express.Router();
const { usageTracker } = require('../../middleware/usageTracker');
const { scrapeWithFloodProtection } = require('../../services/scrapeRequestService');
const { getCachedTweet } = require('../../services/cacheService');
const { successResponse, badRequest, notFound, serverError, serviceBusy, errorResponse } = require('../../utils/errors');
const { parseCSV, isValidTweetId, truncateResults } = require('../../utils/helpers');

function sendScrapeResult(res, scrapeResult, limit) {
  if (scrapeResult.blocked) {
    return serviceBusy(res, `${scrapeResult.reason}: limit ${scrapeResult.limit} exceeded`);
  }
  if (scrapeResult.stale) {
    res.set('X-Cache', 'stale');
    res.set('X-Cache-Age', String(scrapeResult.cacheAge));
  }
  const data = limit ? truncateResults(scrapeResult.result, limit) : scrapeResult.result;
  return successResponse(res, data);
}

/**
 * @swagger
 * /v1/tweet/detail:
 *   get:
 *     summary: Get full tweet data
 *     description: Returns complete data for a single tweet including engagement metrics, media, and author info. Cached for 1 minute.
 *     tags: [Tweet]
 *     parameters:
 *       - in: query
 *         name: tweetId
 *         required: true
 *         schema:
 *           type: string
 *           example: "1234567890123456789"
 *         description: Numeric tweet ID
 *     responses:
 *       200:
 *         description: Full tweet data
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: success
 *                 data:
 *                   $ref: '#/components/schemas/Tweet'
 *       400:
 *         description: Missing or invalid tweetId
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: Tweet not found or deleted
 */
router.get('/detail', usageTracker('tweet'), async (req, res) => {
  const { tweetId } = req.query;
  if (!tweetId) return badRequest(res, 'tweetId required');
  if (!isValidTweetId(tweetId)) return badRequest(res, 'Invalid tweetId format');

  try {
    const cached = await getCachedTweet(tweetId);
    if (cached) return successResponse(res, cached);

    const scrapeResult = await scrapeWithFloodProtection(req, 'tweet_detail', { tweetId });
    if (scrapeResult.blocked) return serviceBusy(res, `${scrapeResult.reason}: limit ${scrapeResult.limit} exceeded`);
    if (!scrapeResult.result) return notFound(res, 'Tweet');
    return sendScrapeResult(res, scrapeResult);
  } catch (err) {
    if (err.message === 'Request failed' || err.message === 'Request timed out') {
      return notFound(res, 'Tweet');
    }
    return serverError(res);
  }
});

/**
 * @swagger
 * /v1/tweet/batch:
 *   get:
 *     summary: Get multiple tweets
 *     description: Returns data for up to 100 tweets at once. Supply comma-separated tweet IDs.
 *     tags: [Tweet]
 *     parameters:
 *       - in: query
 *         name: tweetIds
 *         required: true
 *         schema:
 *           type: string
 *           example: "1234567890123456789,9876543210987654321"
 *         description: Comma-separated tweet IDs (max 100)
 *     responses:
 *       200:
 *         description: Array of tweets
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: success
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Tweet'
 *       400:
 *         description: Missing tweetIds or exceeds limit
 */
router.get('/batch', usageTracker('tweet'), async (req, res) => {
  const tweetIds = parseCSV(req.query.tweetIds);
  if (!tweetIds.length) return badRequest(res, 'tweetIds required');
  if (tweetIds.length > 100) return badRequest(res, 'Max 100 tweet IDs per request');

  try {
    const scrapeResult = await scrapeWithFloodProtection(req, 'tweet_batch', { tweetIds });
    if (scrapeResult.blocked) return serviceBusy(res, `${scrapeResult.reason}: limit ${scrapeResult.limit} exceeded`);
    if (scrapeResult.stale) {
      res.set('X-Cache', 'stale');
      res.set('X-Cache-Age', String(scrapeResult.cacheAge));
    }
    return successResponse(res, scrapeResult.result?.tweets || []);
  } catch (err) {
    return serverError(res);
  }
});

/**
 * @swagger
 * /v1/tweet/replies:
 *   get:
 *     summary: Get replies to a tweet
 *     description: Returns tweets that are direct replies to the specified tweet.
 *     tags: [Tweet]
 *     parameters:
 *       - in: query
 *         name: tweetId
 *         required: true
 *         schema:
 *           type: string
 *           example: "1234567890123456789"
 *         description: Numeric tweet ID
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *           example: 20
 *         description: Number of replies to return
 *       - in: query
 *         name: cursor
 *         schema:
 *           type: string
 *         description: Pagination cursor from previous response
 *     responses:
 *       200:
 *         description: Replies with pagination cursor
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: success
 *                 data:
 *                   type: object
 *                   properties:
 *                     tweets:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/Tweet'
 *                     cursor:
 *                       type: string
 *       400:
 *         description: Missing tweetId
 */
router.get('/replies', usageTracker('tweet'), async (req, res) => {
  const { tweetId, limit = 20, cursor } = req.query;
  if (!tweetId) return badRequest(res, 'tweetId required');
  const parsedLimit = parseInt(limit, 10);

  try {
    const query = `conversation_id:${tweetId}`;
    const scrapeResult = await scrapeWithFloodProtection(req, 'search', {
      query, limit: parsedLimit, cursor, sort: 'Latest',
    });
    if (scrapeResult.blocked) return serviceBusy(res, `${scrapeResult.reason}: limit ${scrapeResult.limit} exceeded`);
    return sendScrapeResult(res, scrapeResult, parsedLimit);
  } catch (err) {
    return serverError(res);
  }
});

/**
 * @swagger
 * /v1/tweet/quotes:
 *   get:
 *     summary: Get quote tweets
 *     description: Returns tweets that quote (retweet with comment) the specified tweet.
 *     tags: [Tweet]
 *     parameters:
 *       - in: query
 *         name: tweetId
 *         required: true
 *         schema:
 *           type: string
 *           example: "1234567890123456789"
 *         description: Numeric tweet ID
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *           example: 20
 *         description: Number of quote tweets to return
 *       - in: query
 *         name: cursor
 *         schema:
 *           type: string
 *         description: Pagination cursor from previous response
 *     responses:
 *       200:
 *         description: Quote tweets with pagination cursor
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: success
 *                 data:
 *                   type: object
 *                   properties:
 *                     tweets:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/Tweet'
 *                     cursor:
 *                       type: string
 *       400:
 *         description: Missing tweetId
 */
router.get('/quotes', usageTracker('tweet'), async (req, res) => {
  const { tweetId, limit = 20, cursor } = req.query;
  if (!tweetId) return badRequest(res, 'tweetId required');
  const parsedLimit = parseInt(limit, 10);

  try {
    const query = `quoted_tweet_id:${tweetId}`;
    const scrapeResult = await scrapeWithFloodProtection(req, 'search', {
      query, limit: parsedLimit, cursor, sort: 'Latest',
    });
    if (scrapeResult.blocked) return serviceBusy(res, `${scrapeResult.reason}: limit ${scrapeResult.limit} exceeded`);
    return sendScrapeResult(res, scrapeResult, parsedLimit);
  } catch (err) {
    return serverError(res);
  }
});

// ── DISABLED: Twitter killed these endpoints (Apr 2024+) ──────────────
// Retweeters: queryId returns 404 — removed from Twitter's GraphQL API.
// Likers/Favoriters: endpoint responds but returns TimelineTerminateTimeline
//   (Twitter made likes private by default in Jun 2024).
// Kept here for re-enablement if Twitter restores access.
//
// router.get('/retweeters', usageTracker('profile'), async (req, res) => {
//   const { tweetId, limit = 20, cursor } = req.query;
//   if (!tweetId) return badRequest(res, 'tweetId required');
//   const parsedLimit = parseInt(limit, 10);
//   try {
//     const scrapeResult = await scrapeWithFloodProtection(req, 'retweeters', {
//       tweetId, limit: parsedLimit, cursor,
//     });
//     if (scrapeResult.blocked) return serviceBusy(res, `${scrapeResult.reason}: limit ${scrapeResult.limit} exceeded`);
//     return sendScrapeResult(res, scrapeResult, parsedLimit);
//   } catch (err) { return serverError(res); }
// });
//
// router.get('/likers', usageTracker('profile'), async (req, res) => {
//   const { tweetId, limit = 20, cursor } = req.query;
//   if (!tweetId) return badRequest(res, 'tweetId required');
//   const parsedLimit = parseInt(limit, 10);
//   try {
//     const scrapeResult = await scrapeWithFloodProtection(req, 'likers', {
//       tweetId, limit: parsedLimit, cursor,
//     });
//     if (scrapeResult.blocked) return serviceBusy(res, `${scrapeResult.reason}: limit ${scrapeResult.limit} exceeded`);
//     return sendScrapeResult(res, scrapeResult, parsedLimit);
//   } catch (err) { return serverError(res); }
// });
// ── END DISABLED ──────────────────────────────────────────────────────

/**
 * @swagger
 * /v1/tweet/thread:
 *   get:
 *     summary: Get full conversation thread
 *     description: Returns the full conversation thread for a tweet, including the original tweet and all replies in the conversation.
 *     tags: [Tweet]
 *     parameters:
 *       - in: query
 *         name: tweetId
 *         required: true
 *         schema:
 *           type: string
 *           example: "1234567890123456789"
 *         description: Numeric tweet ID (any tweet in the thread)
 *     responses:
 *       200:
 *         description: Full conversation thread
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: success
 *                 data:
 *                   type: object
 *                   properties:
 *                     tweets:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/Tweet'
 *                     cursor:
 *                       type: string
 *       400:
 *         description: Missing tweetId
 */
router.get('/thread', usageTracker('tweet'), async (req, res) => {
  const { tweetId } = req.query;
  if (!tweetId) return badRequest(res, 'tweetId required');

  try {
    const query = `conversation_id:${tweetId}`;
    const scrapeResult = await scrapeWithFloodProtection(req, 'search', {
      query, limit: 50, sort: 'Latest',
    });
    if (scrapeResult.blocked) return serviceBusy(res, `${scrapeResult.reason}: limit ${scrapeResult.limit} exceeded`);
    return sendScrapeResult(res, scrapeResult);
  } catch (err) {
    return serverError(res);
  }
});

module.exports = router;
