const express = require('express');
const router = express.Router();
const { usageTracker } = require('../../middleware/usageTracker');
const { scrapeWithFloodProtection } = require('../../services/scrapeRequestService');
const { successResponse, badRequest, serverError, serviceBusy } = require('../../utils/errors');

/**
 * @swagger
 * /v1/trends:
 *   get:
 *     summary: Get current trending topics
 *     description: Returns currently trending topics and hashtags on Twitter. Optionally filter by location using WOEID. Cached for 5 minutes.
 *     tags: [Trends]
 *     parameters:
 *       - in: query
 *         name: category
 *         schema:
 *           type: string
 *           enum: [trending, news, sports, entertainment]
 *           default: trending
 *         description: Filter trends by category
 *       - in: query
 *         name: woeid
 *         schema:
 *           type: string
 *           default: "1"
 *           example: "23424977"
 *         description: "Where On Earth ID for location-based trends. Common values: 1=Worldwide, 23424977=US, 23424975=UK, 23424856=Japan, 23424848=India"
 *     responses:
 *       200:
 *         description: List of trending topics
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
 *                     trends:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/TrendItem'
 */
router.get('/', usageTracker('search'), async (req, res) => {
  const woeid = req.query.woeid || '1';
  if (!/^\d+$/.test(woeid)) return badRequest(res, 'woeid must be a valid numeric location ID');

  try {
    const scrapeResult = await scrapeWithFloodProtection(req, 'trends', {
      category: req.query.category || 'trending',
      woeid,
    });
    if (scrapeResult.blocked) return serviceBusy(res, `${scrapeResult.reason}: limit ${scrapeResult.limit} exceeded`);
    if (scrapeResult.stale) {
      res.set('X-Cache', 'stale');
      res.set('X-Cache-Age', String(scrapeResult.cacheAge));
    }
    return successResponse(res, scrapeResult.result);
  } catch (err) {
    return serverError(res);
  }
});

module.exports = router;
