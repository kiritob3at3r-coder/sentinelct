const express = require('express');
const router = express.Router();
const { usageTracker } = require('../../middleware/usageTracker');
const { scrapeWithFloodProtection } = require('../../services/scrapeRequestService');
const { successResponse, badRequest, serverError, serviceBusy } = require('../../utils/errors');
const { truncateResults } = require('../../utils/helpers');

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
 * /v1/search/tweets:
 *   get:
 *     summary: Advanced tweet search
 *     description: |
 *       Search for tweets using Twitter's advanced search operators.
 *
 *       **Supported operators:** `from:user`, `to:user`, `@mention`, `since:YYYY-MM-DD`, `until:YYYY-MM-DD`, `min_faves:N`, `min_retweets:N`, `filter:media`, `filter:links`, `lang:en`, `-filter:replies`
 *
 *       **Examples:**
 *       - `from:elonmusk bitcoin` — Elon's tweets about bitcoin
 *       - `$SOL min_faves:100 -filter:replies` — Popular SOL tweets, no replies
 *       - `@pumpdotfun since:2024-01-01 filter:media` — Media tweets mentioning pump.fun
 *     tags: [Search]
 *     parameters:
 *       - in: query
 *         name: query
 *         required: true
 *         schema:
 *           type: string
 *           example: "$SOL min_faves:100"
 *         description: Search query with optional Twitter operators
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *           minimum: 1
 *           maximum: 100
 *           example: 20
 *         description: Number of tweets to return
 *       - in: query
 *         name: cursor
 *         schema:
 *           type: string
 *         description: Pagination cursor from previous response
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           enum: [latest, top]
 *           default: latest
 *         description: Sort order — "latest" for chronological, "top" for most popular
 *     responses:
 *       200:
 *         description: Search results with pagination cursor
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
 *                       description: Cursor for next page (null if no more results)
 *       400:
 *         description: Missing query
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/tweets', usageTracker('search'), async (req, res) => {
  const { query, limit = 20, cursor, sort = 'latest' } = req.query;
  if (!query) return badRequest(res, 'query required');
  const parsedLimit = parseInt(limit, 10);

  try {
    const scrapeResult = await scrapeWithFloodProtection(req, 'search', {
      query,
      limit: parsedLimit,
      cursor,
      sort: sort === 'top' ? 'Top' : 'Latest',
    });
    if (scrapeResult.blocked) return serviceBusy(res, `${scrapeResult.reason}: limit ${scrapeResult.limit} exceeded`);
    return sendScrapeResult(res, scrapeResult, parsedLimit);
  } catch (err) {
    return serverError(res);
  }
});

/**
 * @swagger
 * /v1/search/users:
 *   get:
 *     summary: Search for users
 *     description: Search for Twitter users by keyword. Matches against usernames, display names, and bios.
 *     tags: [Search]
 *     parameters:
 *       - in: query
 *         name: query
 *         required: true
 *         schema:
 *           type: string
 *           example: crypto developer
 *         description: Search query
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *           example: 20
 *         description: Number of users to return
 *       - in: query
 *         name: cursor
 *         schema:
 *           type: string
 *         description: Pagination cursor from previous response
 *     responses:
 *       200:
 *         description: Matching user profiles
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
 *                     users:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/UserProfile'
 *                     cursor:
 *                       type: string
 *       400:
 *         description: Missing query
 */
router.get('/users', usageTracker('profile'), async (req, res) => {
  const { query, limit = 20, cursor } = req.query;
  if (!query) return badRequest(res, 'query required');
  const parsedLimit = parseInt(limit, 10);

  try {
    const scrapeResult = await scrapeWithFloodProtection(req, 'search_users', {
      query, limit: parsedLimit, cursor,
    });
    if (scrapeResult.blocked) return serviceBusy(res, `${scrapeResult.reason}: limit ${scrapeResult.limit} exceeded`);
    return sendScrapeResult(res, scrapeResult, parsedLimit);
  } catch (err) {
    return serverError(res);
  }
});

module.exports = router;
