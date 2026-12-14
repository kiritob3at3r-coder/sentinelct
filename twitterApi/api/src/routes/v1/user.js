const express = require('express');
const router = express.Router();
const { usageTracker } = require('../../middleware/usageTracker');
const { scrapeWithFloodProtection } = require('../../services/scrapeRequestService');
const { getCachedUser, getCachedUserById, getRecentTweets } = require('../../services/cacheService');
const { successResponse, badRequest, notFound, serverError, serviceBusy } = require('../../utils/errors');
const { parseCSV, isValidUserId, truncateResults } = require('../../utils/helpers');

/** Send scrape result with stale-cache headers when applicable. */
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
 * /v1/user/info:
 *   get:
 *     summary: Get user profile
 *     description: Returns a full Twitter/X user profile by username or user ID. Cached for 5 minutes.
 *     tags: [User]
 *     parameters:
 *       - in: query
 *         name: username
 *         schema:
 *           type: string
 *           example: elonmusk
 *         description: Twitter username (without @). Either username or userId is required.
 *       - in: query
 *         name: userId
 *         schema:
 *           type: string
 *           example: "44196397"
 *         description: Numeric Twitter user ID. Either username or userId is required.
 *     responses:
 *       200:
 *         description: User profile
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: success
 *                 data:
 *                   $ref: '#/components/schemas/UserProfile'
 *       400:
 *         description: Missing parameters
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: User not found
 */
router.get('/info', usageTracker('profile'), async (req, res) => {
  const { username, userId } = req.query;
  if (!username && !userId) return badRequest(res, 'username or userId required');

  try {
    // Check cache first
    let cached = username ? await getCachedUser(username) : await getCachedUserById(userId);
    if (cached) return successResponse(res, cached);

    // Request scrape with flood protection
    const scrapeResult = await scrapeWithFloodProtection(req, 'user_info', { username, userId });
    if (scrapeResult.blocked) return serviceBusy(res, `${scrapeResult.reason}: limit ${scrapeResult.limit} exceeded`);
    if (!scrapeResult.result) return notFound(res, 'User');
    return sendScrapeResult(res, scrapeResult);
  } catch (err) {
    if (err.message === 'Request failed' || err.message === 'Request timed out') {
      return notFound(res, 'User');
    }
    return serverError(res);
  }
});

/**
 * @swagger
 * /v1/user/batch:
 *   get:
 *     summary: Get multiple user profiles
 *     description: Returns profiles for up to 100 users at once. Supply either comma-separated usernames or user IDs.
 *     tags: [User]
 *     parameters:
 *       - in: query
 *         name: usernames
 *         schema:
 *           type: string
 *           example: "elonmusk,naval,pmarca"
 *         description: Comma-separated usernames (max 100)
 *       - in: query
 *         name: userIds
 *         schema:
 *           type: string
 *           example: "44196397,745273,1652541"
 *         description: Comma-separated numeric user IDs (max 100)
 *     responses:
 *       200:
 *         description: Array of user profiles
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
 *                     $ref: '#/components/schemas/UserProfile'
 *       400:
 *         description: Missing parameters or exceeds limit
 */
router.get('/batch', usageTracker('profile'), async (req, res) => {
  const userIds = parseCSV(req.query.userIds);
  const usernames = parseCSV(req.query.usernames);
  if (!userIds.length && !usernames.length) return badRequest(res, 'userIds or usernames required');
  if (userIds.length + usernames.length > 100) return badRequest(res, 'Max 100 users per request');

  try {
    const type = usernames.length ? 'user_batch_by_name' : 'user_batch';
    const params = usernames.length ? { usernames } : { userIds };
    const scrapeResult = await scrapeWithFloodProtection(req, type, params);
    if (scrapeResult.blocked) return serviceBusy(res, `${scrapeResult.reason}: limit ${scrapeResult.limit} exceeded`);
    if (scrapeResult.stale) {
      res.set('X-Cache', 'stale');
      res.set('X-Cache-Age', String(scrapeResult.cacheAge));
    }
    return successResponse(res, scrapeResult.result?.users || []);
  } catch (err) {
    return serverError(res);
  }
});

/**
 * @swagger
 * /v1/user/tweets:
 *   get:
 *     summary: Get user's tweets
 *     description: Returns a paginated timeline of a user's tweets. Use the cursor from the response to fetch the next page.
 *     tags: [User]
 *     parameters:
 *       - in: query
 *         name: username
 *         required: true
 *         schema:
 *           type: string
 *           example: elonmusk
 *         description: Twitter username (without @)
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
 *     responses:
 *       200:
 *         description: User tweets with pagination cursor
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
 *         description: Missing username
 */
router.get('/tweets', usageTracker('tweet'), async (req, res) => {
  const { username, limit = 20, cursor } = req.query;
  if (!username) return badRequest(res, 'username required');
  const parsedLimit = parseInt(limit, 10);

  try {
    const scrapeResult = await scrapeWithFloodProtection(req, 'user_tweets', {
      username, limit: parsedLimit, cursor,
    });
    if (scrapeResult.blocked) return serviceBusy(res, `${scrapeResult.reason}: limit ${scrapeResult.limit} exceeded`);
    return sendScrapeResult(res, scrapeResult, parsedLimit);
  } catch (err) {
    return serverError(res);
  }
});

/**
 * @swagger
 * /v1/user/last_tweets:
 *   get:
 *     summary: Get user's most recent tweets
 *     description: Returns the most recent tweets for a user. Faster than /tweets because it checks the real-time monitoring cache first. No pagination — returns up to 20 tweets.
 *     tags: [User]
 *     parameters:
 *       - in: query
 *         name: username
 *         required: true
 *         schema:
 *           type: string
 *           example: pumpdotfun
 *         description: Twitter username (without @)
 *     responses:
 *       200:
 *         description: Recent tweets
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
 *       400:
 *         description: Missing username
 */
router.get('/last_tweets', usageTracker('tweet'), async (req, res) => {
  const { username } = req.query;
  if (!username) return badRequest(res, 'username required');

  try {
    // Check cache for recent tweets from list monitoring
    const cached = await getRecentTweets(username, 20);
    if (cached) return successResponse(res, { tweets: cached });

    const scrapeResult = await scrapeWithFloodProtection(req, 'user_tweets', {
      username, limit: 20,
    });
    if (scrapeResult.blocked) return serviceBusy(res, `${scrapeResult.reason}: limit ${scrapeResult.limit} exceeded`);
    return sendScrapeResult(res, scrapeResult);
  } catch (err) {
    return serverError(res);
  }
});

/**
 * @swagger
 * /v1/user/followers:
 *   get:
 *     summary: Get user's followers
 *     description: Returns a paginated list of accounts following the specified user.
 *     tags: [User]
 *     parameters:
 *       - in: query
 *         name: username
 *         required: true
 *         schema:
 *           type: string
 *           example: elonmusk
 *         description: Twitter username (without @)
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *           example: 20
 *         description: Number of followers to return
 *       - in: query
 *         name: cursor
 *         schema:
 *           type: string
 *         description: Pagination cursor from previous response
 *     responses:
 *       200:
 *         description: Followers list with pagination cursor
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
 *         description: Missing username
 */
router.get('/followers', usageTracker('follower'), async (req, res) => {
  const { username, limit = 20, cursor } = req.query;
  if (!username) return badRequest(res, 'username required');
  const parsedLimit = parseInt(limit, 10);

  try {
    const scrapeResult = await scrapeWithFloodProtection(req, 'followers', {
      username, limit: parsedLimit, cursor,
    });
    if (scrapeResult.blocked) return serviceBusy(res, `${scrapeResult.reason}: limit ${scrapeResult.limit} exceeded`);
    return sendScrapeResult(res, scrapeResult, parsedLimit);
  } catch (err) {
    return serverError(res);
  }
});

/**
 * @swagger
 * /v1/user/following:
 *   get:
 *     summary: Get accounts user is following
 *     description: Returns a paginated list of accounts the specified user follows. Some users have restricted following lists.
 *     tags: [User]
 *     parameters:
 *       - in: query
 *         name: username
 *         required: true
 *         schema:
 *           type: string
 *           example: elonmusk
 *         description: Twitter username (without @)
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *           example: 20
 *         description: Number of accounts to return
 *       - in: query
 *         name: cursor
 *         schema:
 *           type: string
 *         description: Pagination cursor from previous response
 *     responses:
 *       200:
 *         description: Following list with pagination cursor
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
 *         description: Missing username
 */
router.get('/following', usageTracker('follower'), async (req, res) => {
  const { username, limit = 20, cursor } = req.query;
  if (!username) return badRequest(res, 'username required');
  const parsedLimit = parseInt(limit, 10);

  try {
    const scrapeResult = await scrapeWithFloodProtection(req, 'following', {
      username, limit: parsedLimit, cursor,
    });
    if (scrapeResult.blocked) return serviceBusy(res, `${scrapeResult.reason}: limit ${scrapeResult.limit} exceeded`);
    return sendScrapeResult(res, scrapeResult, parsedLimit);
  } catch (err) {
    return serverError(res);
  }
});

/**
 * @swagger
 * /v1/user/mentions:
 *   get:
 *     summary: Get tweets mentioning a user
 *     description: Returns tweets that mention (@) the specified user.
 *     tags: [User]
 *     parameters:
 *       - in: query
 *         name: username
 *         required: true
 *         schema:
 *           type: string
 *           example: elonmusk
 *         description: Twitter username (without @)
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *           example: 20
 *         description: Number of tweets to return
 *     responses:
 *       200:
 *         description: Tweets mentioning the user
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
 *         description: Missing username
 */
router.get('/mentions', usageTracker('tweet'), async (req, res) => {
  const { username, limit = 20 } = req.query;
  if (!username) return badRequest(res, 'username required');
  const parsedLimit = parseInt(limit, 10);

  try {
    const scrapeResult = await scrapeWithFloodProtection(req, 'user_mentions', {
      username, limit: parsedLimit,
    });
    if (scrapeResult.blocked) return serviceBusy(res, `${scrapeResult.reason}: limit ${scrapeResult.limit} exceeded`);
    return sendScrapeResult(res, scrapeResult, parsedLimit);
  } catch (err) {
    return serverError(res);
  }
});

/**
 * @swagger
 * /v1/user/verified_followers:
 *   get:
 *     summary: Get verified/blue followers
 *     description: Returns only verified (blue checkmark) followers of the specified user.
 *     tags: [User]
 *     parameters:
 *       - in: query
 *         name: username
 *         required: true
 *         schema:
 *           type: string
 *           example: elonmusk
 *         description: Twitter username (without @)
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *           example: 20
 *         description: Number of followers to return
 *       - in: query
 *         name: cursor
 *         schema:
 *           type: string
 *         description: Pagination cursor from previous response
 *     responses:
 *       200:
 *         description: Verified followers with pagination cursor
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
 *         description: Missing username
 */
router.get('/verified_followers', usageTracker('follower'), async (req, res) => {
  const { username, limit = 20, cursor } = req.query;
  if (!username) return badRequest(res, 'username required');
  const parsedLimit = parseInt(limit, 10);

  try {
    const scrapeResult = await scrapeWithFloodProtection(req, 'verified_followers', {
      username, limit: parsedLimit, cursor,
    });
    if (scrapeResult.blocked) return serviceBusy(res, `${scrapeResult.reason}: limit ${scrapeResult.limit} exceeded`);
    return sendScrapeResult(res, scrapeResult, parsedLimit);
  } catch (err) {
    return serverError(res);
  }
});

/**
 * @swagger
 * /v1/user/about:
 *   get:
 *     summary: Get extended profile info
 *     description: Returns extended profile information including professional category, pinned tweets, and highlight info.
 *     tags: [User]
 *     parameters:
 *       - in: query
 *         name: username
 *         required: true
 *         schema:
 *           type: string
 *           example: elonmusk
 *         description: Twitter username (without @)
 *     responses:
 *       200:
 *         description: Extended user profile
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: success
 *                 data:
 *                   $ref: '#/components/schemas/UserProfile'
 *       400:
 *         description: Missing username
 */
router.get('/about', usageTracker('profile'), async (req, res) => {
  const { username } = req.query;
  if (!username) return badRequest(res, 'username required');

  try {
    const scrapeResult = await scrapeWithFloodProtection(req, 'user_info', { username });
    if (scrapeResult.blocked) return serviceBusy(res, `${scrapeResult.reason}: limit ${scrapeResult.limit} exceeded`);
    return sendScrapeResult(res, scrapeResult);
  } catch (err) {
    return serverError(res);
  }
});

/**
 * @swagger
 * /v1/user/search:
 *   get:
 *     summary: Search for users
 *     description: Search for Twitter users by keyword. Matches against usernames, display names, and bios.
 *     tags: [User]
 *     parameters:
 *       - in: query
 *         name: query
 *         required: true
 *         schema:
 *           type: string
 *           example: crypto developer
 *         description: Search query (matches name, username, and bio)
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
router.get('/search', usageTracker('profile'), async (req, res) => {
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

// ── DISABLED: Twitter made likes private by default (Jun 2024) ────────
// The Likes GraphQL endpoint returns an empty timeline for all users
// unless the target user has explicitly opted into public likes.
// Kept here for re-enablement if Twitter restores access.
//
// router.get('/likes', usageTracker('tweet'), async (req, res) => {
//   const { username, limit = 20, cursor } = req.query;
//   if (!username) return badRequest(res, 'username required');
//   const parsedLimit = parseInt(limit, 10);
//   try {
//     const scrapeResult = await scrapeWithFloodProtection(req, 'user_likes', {
//       username, limit: parsedLimit, cursor,
//     });
//     if (scrapeResult.blocked) return serviceBusy(res, `${scrapeResult.reason}: limit ${scrapeResult.limit} exceeded`);
//     return sendScrapeResult(res, scrapeResult, parsedLimit);
//   } catch (err) { return serverError(res); }
// });
// ── END DISABLED ──────────────────────────────────────────────────────

/**
 * @swagger
 * /v1/user/media:
 *   get:
 *     summary: Get user's media tweets
 *     description: Returns a paginated list of the user's tweets that contain media (photos, videos, GIFs). Cached for 2 minutes.
 *     tags: [User]
 *     parameters:
 *       - in: query
 *         name: username
 *         required: true
 *         schema:
 *           type: string
 *           example: elonmusk
 *         description: Twitter username (without @)
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *           example: 20
 *         description: Number of tweets to return
 *       - in: query
 *         name: cursor
 *         schema:
 *           type: string
 *         description: Pagination cursor from previous response
 *     responses:
 *       200:
 *         description: Media tweets with pagination cursor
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
 *         description: Missing username
 */
router.get('/media', usageTracker('tweet'), async (req, res) => {
  const { username, limit = 20, cursor } = req.query;
  if (!username) return badRequest(res, 'username required');
  const parsedLimit = parseInt(limit, 10);

  try {
    const scrapeResult = await scrapeWithFloodProtection(req, 'user_media', {
      username, limit: parsedLimit, cursor,
    });
    if (scrapeResult.blocked) return serviceBusy(res, `${scrapeResult.reason}: limit ${scrapeResult.limit} exceeded`);
    return sendScrapeResult(res, scrapeResult, parsedLimit);
  } catch (err) {
    return serverError(res);
  }
});

/**
 * @swagger
 * /v1/user/pinned:
 *   get:
 *     summary: Get user's pinned tweet
 *     description: Returns the user's pinned tweet. Returns null data if the user has no pinned tweet. Cached for 5 minutes.
 *     tags: [User]
 *     parameters:
 *       - in: query
 *         name: username
 *         required: true
 *         schema:
 *           type: string
 *           example: elonmusk
 *         description: Twitter username (without @)
 *     responses:
 *       200:
 *         description: Pinned tweet (or null if none)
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
 *         description: Missing username
 */
router.get('/pinned', usageTracker('tweet'), async (req, res) => {
  const { username } = req.query;
  if (!username) return badRequest(res, 'username required');

  try {
    const scrapeResult = await scrapeWithFloodProtection(req, 'user_pinned', { username });
    if (scrapeResult.blocked) return serviceBusy(res, `${scrapeResult.reason}: limit ${scrapeResult.limit} exceeded`);
    return successResponse(res, scrapeResult.result);
  } catch (err) {
    return serverError(res);
  }
});

module.exports = router;
