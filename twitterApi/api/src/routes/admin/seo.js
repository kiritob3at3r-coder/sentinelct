const express = require('express');
const router = express.Router();
const SiteSettings = require('../../db/models/SiteSettings');
const Article = require('../../db/models/Article');
const { successResponse, badRequest, serverError } = require('../../utils/errors');

// GET /admin/dashboard/seo — current SEO settings
router.get('/', async (req, res) => {
  try {
    let settings = await SiteSettings.findById('seo').lean();
    if (!settings) {
      settings = {
        _id: 'seo',
        defaultTitle: 'SentinelCT — Real-Time Twitter/X Data API',
        defaultDescription: 'Fast, real-time Twitter/X data API with crypto intelligence. Contract detection, DexScreener enrichment, WebSocket streaming, and advanced search.',
        defaultKeywords: '',
        defaultOgImage: 'https://sentinel-ct.fun/og-default.png',
        googleVerification: '',
        bingVerification: '',
        customHeadTags: '',
        robotsTxt: '',
        updatedAt: new Date(),
      };
    }
    return successResponse(res, settings);
  } catch (err) {
    return serverError(res);
  }
});

// PUT /admin/dashboard/seo — update SEO settings
router.put('/', async (req, res) => {
  try {
    const allowed = [
      'defaultTitle', 'defaultDescription', 'defaultKeywords', 'defaultOgImage',
      'googleVerification', 'bingVerification', 'customHeadTags', 'robotsTxt',
    ];
    const update = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) update[key] = req.body[key];
    }
    update.updatedAt = new Date();

    const settings = await SiteSettings.findByIdAndUpdate(
      'seo',
      { $set: update },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    ).lean();

    return successResponse(res, settings);
  } catch (err) {
    return serverError(res);
  }
});

// POST /admin/dashboard/seo/regenerate-sitemap — just clears cache so next request rebuilds
router.post('/regenerate-sitemap', async (req, res) => {
  try {
    // Clear sitemap cache in Redis if available
    const redis = req.app.locals.redis;
    if (redis) {
      await redis.del('twapi:sitemap_cache');
    }
    return successResponse(res, { message: 'Sitemap cache cleared. Next request will regenerate.' });
  } catch (err) {
    return serverError(res);
  }
});

module.exports = router;
