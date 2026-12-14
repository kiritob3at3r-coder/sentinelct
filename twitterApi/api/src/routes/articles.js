const express = require('express');
const router = express.Router();
const Article = require('../db/models/Article');
const { successResponse, notFound, serverError } = require('../utils/errors');

// GET /articles — list published articles (public)
router.get('/', async (req, res) => {
  try {
    const { category, page = 1, limit = 20 } = req.query;
    const filter = { isPublished: true };
    if (category) filter.category = category;

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [articles, total] = await Promise.all([
      Article.find(filter)
        .select('slug title excerpt coverImage category tags author publishedAt createdAt')
        .sort({ publishedAt: -1 })
        .skip(skip)
        .limit(parseInt(limit))
        .lean(),
      Article.countDocuments(filter),
    ]);

    return successResponse(res, articles, { total, page: parseInt(page), limit: parseInt(limit) });
  } catch (err) {
    return serverError(res);
  }
});

// GET /articles/:slug — single article (public)
router.get('/:slug', async (req, res) => {
  try {
    const article = await Article.findOne({ slug: req.params.slug, isPublished: true }).lean();
    if (!article) return notFound(res, 'Article');
    return successResponse(res, article);
  } catch (err) {
    return serverError(res);
  }
});

module.exports = router;
