const express = require('express');
const router = express.Router();
const { usageTracker } = require('../../middleware/usageTracker');
const { scrapeWithFloodProtection } = require('../../services/scrapeRequestService');
const { successResponse, badRequest, notFound, serverError, serviceBusy } = require('../../utils/errors');
const { truncateResults } = require('../../utils/helpers');

/**
 * Check if a list scrape result indicates a non-existent list.
 * The scraper constructs response objects with listId baked in even for
 * non-existent lists, so we can't rely on object emptiness.
 * The reliable signal: a non-existent list has no name (empty string or falsy).
 */
function isListNotFound(result) {
  if (!result) return true;
  if (typeof result === 'object' && Object.keys(result).length === 0) return true;
  // Non-existent lists return with empty name
  if ('name' in result && !result.name) return true;
  return false;
}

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
 * /v1/list/tweets:
 *   get:
 *     summary: Get list tweets
 *     description: |
 *       Returns tweets from any public Twitter/X list timeline. Provide the numeric list ID
 *       (visible in the list URL on twitter.com).
 *
 *       **Credits:** 15 per tweet returned &nbsp;|&nbsp; **Cache:** 2 minutes
 *     tags: [Lists]
 *     parameters:
 *       - in: query
 *         name: listId
 *         required: true
 *         schema:
 *           type: string
 *           example: "1580661955991961602"
 *         description: Numeric Twitter list ID
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *           minimum: 1
 *           maximum: 100
 *         description: Number of tweets to return
 *       - in: query
 *         name: cursor
 *         schema:
 *           type: string
 *         description: Pagination cursor from previous response
 *     responses:
 *       200:
 *         description: List tweets with pagination cursor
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
 *         description: Missing listId
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/tweets', usageTracker('tweet'), async (req, res) => {
  const { listId, limit = 20, cursor } = req.query;
  if (!listId) return badRequest(res, 'listId required');
  const parsedLimit = parseInt(limit, 10);

  try {
    const scrapeResult = await scrapeWithFloodProtection(req, 'list_tweets', {
      listId, limit: parsedLimit, cursor,
    });
    if (scrapeResult.blocked) return serviceBusy(res, `${scrapeResult.reason}: limit ${scrapeResult.limit} exceeded`);
    if (isListNotFound(scrapeResult.result)) return notFound(res, 'List');
    return sendScrapeResult(res, scrapeResult, parsedLimit);
  } catch (err) {
    if (err.message === 'Request failed' || err.message === 'Request timed out') {
      return notFound(res, 'List');
    }
    return serverError(res);
  }
});

/**
 * @swagger
 * /v1/list/details:
 *   get:
 *     summary: Get list details
 *     description: |
 *       Returns metadata for any public Twitter/X list — name, description, member count,
 *       subscriber count, creator profile, creation date, and banner image.
 *
 *       **Credits:** 18 per request &nbsp;|&nbsp; **Cache:** 5 minutes
 *     tags: [Lists]
 *     parameters:
 *       - in: query
 *         name: listId
 *         required: true
 *         schema:
 *           type: string
 *           example: "1580661955991961602"
 *         description: Numeric Twitter list ID
 *     responses:
 *       200:
 *         description: List metadata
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
 *                     listId:
 *                       type: string
 *                       example: "1580661955991961602"
 *                     name:
 *                       type: string
 *                       example: Crypto Twitter
 *                     description:
 *                       type: string
 *                       example: Top crypto accounts and thought leaders
 *                     memberCount:
 *                       type: integer
 *                       example: 250
 *                     subscriberCount:
 *                       type: integer
 *                       example: 5000
 *                     creator:
 *                       $ref: '#/components/schemas/UserProfile'
 *                     createdAt:
 *                       type: string
 *                       example: "2022-10-14T00:00:00.000Z"
 *                     bannerUrl:
 *                       type: string
 *                     isPrivate:
 *                       type: boolean
 *                       example: false
 *       400:
 *         description: Missing listId
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: List not found or private
 */
router.get('/details', usageTracker('profile'), async (req, res) => {
  const { listId } = req.query;
  if (!listId) return badRequest(res, 'listId required');

  try {
    const scrapeResult = await scrapeWithFloodProtection(req, 'list_details', { listId });
    if (scrapeResult.blocked) return serviceBusy(res, `${scrapeResult.reason}: limit ${scrapeResult.limit} exceeded`);
    if (isListNotFound(scrapeResult.result)) return notFound(res, 'List');
    return sendScrapeResult(res, scrapeResult);
  } catch (err) {
    // Scraper failure for a specific resource likely means not found
    if (err.message === 'Request failed' || err.message === 'Request timed out') {
      return notFound(res, 'List');
    }
    return serverError(res);
  }
});

/**
 * @swagger
 * /v1/list/members:
 *   get:
 *     summary: Get list members
 *     description: |
 *       Returns members of any public Twitter/X list. Each member is returned as a full user profile.
 *
 *       **Credits:** 15 per member returned &nbsp;|&nbsp; **Cache:** 10 minutes
 *     tags: [Lists]
 *     parameters:
 *       - in: query
 *         name: listId
 *         required: true
 *         schema:
 *           type: string
 *           example: "1580661955991961602"
 *         description: Numeric Twitter list ID
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *           minimum: 1
 *           maximum: 100
 *         description: Number of members to return
 *       - in: query
 *         name: cursor
 *         schema:
 *           type: string
 *         description: Pagination cursor from previous response
 *     responses:
 *       200:
 *         description: List members with pagination cursor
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
 *                       description: Cursor for next page (null if no more results)
 *       400:
 *         description: Missing listId
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/members', usageTracker('follower'), async (req, res) => {
  const { listId, limit = 20, cursor } = req.query;
  if (!listId) return badRequest(res, 'listId required');
  const parsedLimit = parseInt(limit, 10);

  try {
    const scrapeResult = await scrapeWithFloodProtection(req, 'list_members', {
      listId, limit: parsedLimit, cursor,
    });
    if (scrapeResult.blocked) return serviceBusy(res, `${scrapeResult.reason}: limit ${scrapeResult.limit} exceeded`);
    if (isListNotFound(scrapeResult.result)) return notFound(res, 'List');
    return sendScrapeResult(res, scrapeResult, parsedLimit);
  } catch (err) {
    if (err.message === 'Request failed' || err.message === 'Request timed out') {
      return notFound(res, 'List');
    }
    return serverError(res);
  }
});

module.exports = router;
