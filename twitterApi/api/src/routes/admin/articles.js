const express = require('express');
const router = express.Router();
const Article = require('../../db/models/Article');
const { successResponse, badRequest, notFound, serverError } = require('../../utils/errors');

function slugify(str) {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 100);
}

// Extract first image URL from HTML content
function extractFirstImage(html) {
  if (!html) return '';
  const match = html.match(/<img[^>]+src=["']([^"']+)["']/i);
  return match ? match[1] : '';
}

// GET /admin/dashboard/articles — list all articles (including drafts)
router.get('/', async (req, res) => {
  try {
    const articles = await Article.find()
      .select('slug title category isPublished publishedAt createdAt updatedAt')
      .sort({ createdAt: -1 })
      .lean();
    return successResponse(res, articles);
  } catch (err) {
    return serverError(res);
  }
});

// GET /admin/dashboard/articles/:slug — single article detail
router.get('/:slug', async (req, res) => {
  try {
    const article = await Article.findOne({ slug: req.params.slug }).lean();
    if (!article) return notFound(res, 'Article');
    return successResponse(res, article);
  } catch (err) {
    return serverError(res);
  }
});

// POST /admin/dashboard/articles — create article
router.post('/', async (req, res) => {
  try {
    const { title, excerpt, content, coverImage, category, tags, author, metaTitle, metaDescription, ogImage, isPublished } = req.body;

    if (!title || !excerpt || !content) {
      return badRequest(res, 'title, excerpt, and content are required');
    }

    let slug = req.body.slug || slugify(title);
    // Ensure unique slug
    const exists = await Article.findOne({ slug });
    if (exists) slug = `${slug}-${Date.now().toString(36)}`;

    // Auto-extract ogImage from content if not explicitly set
    const resolvedOgImage = ogImage || coverImage || extractFirstImage(content) || '';

    const article = await Article.create({
      slug,
      title,
      excerpt,
      content,
      coverImage: coverImage || '',
      category: category || 'crypto',
      tags: tags || [],
      author: author || 'SentinelCT Research',
      metaTitle: metaTitle || '',
      metaDescription: metaDescription || '',
      ogImage: resolvedOgImage,
      isPublished: isPublished || false,
      publishedAt: isPublished ? new Date() : null,
    });

    return successResponse(res, article.toObject());
  } catch (err) {
    return serverError(res);
  }
});

// PUT /admin/dashboard/articles/:slug — update article
router.put('/:slug', async (req, res) => {
  try {
    const update = {};
    const fields = ['title', 'excerpt', 'content', 'coverImage', 'category', 'tags', 'author', 'metaTitle', 'metaDescription', 'ogImage', 'isPublished'];

    for (const f of fields) {
      if (req.body[f] !== undefined) update[f] = req.body[f];
    }

    // Auto-extract ogImage if content changed and ogImage not explicitly set
    if (update.content && !update.ogImage) {
      const existing = await Article.findOne({ slug: req.params.slug }).lean();
      if (existing && !existing.ogImage) {
        update.ogImage = update.coverImage || existing.coverImage || extractFirstImage(update.content) || '';
      }
    }

    // If publishing for first time, set publishedAt
    if (update.isPublished === true) {
      const existing = await Article.findOne({ slug: req.params.slug });
      if (existing && !existing.publishedAt) {
        update.publishedAt = new Date();
      }
    }

    // If slug is being changed
    if (req.body.slug && req.body.slug !== req.params.slug) {
      const slugExists = await Article.findOne({ slug: req.body.slug });
      if (slugExists) return badRequest(res, 'Slug already taken');
      update.slug = req.body.slug;
    }

    const article = await Article.findOneAndUpdate(
      { slug: req.params.slug },
      { $set: update },
      { new: true },
    );

    if (!article) return notFound(res, 'Article');
    return successResponse(res, article.toObject());
  } catch (err) {
    return serverError(res);
  }
});

// POST /admin/dashboard/articles/backfill-og — backfill ogImage for existing articles
router.post('/backfill-og', async (req, res) => {
  try {
    const articles = await Article.find({ $or: [{ ogImage: '' }, { ogImage: null }, { ogImage: { $exists: false } }] }).lean();
    let updated = 0;
    for (const a of articles) {
      const img = a.coverImage || extractFirstImage(a.content);
      if (img) {
        await Article.updateOne({ _id: a._id }, { $set: { ogImage: img } });
        updated++;
      }
    }
    return successResponse(res, { message: `Backfilled ogImage for ${updated}/${articles.length} articles` });
  } catch (err) {
    return serverError(res);
  }
});

// DELETE /admin/dashboard/articles/:slug — hard delete article
router.delete('/:slug', async (req, res) => {
  try {
    const article = await Article.findOneAndDelete({ slug: req.params.slug });
    if (!article) return notFound(res, 'Article');
    return successResponse(res, { message: `Article "${article.title}" deleted` });
  } catch (err) {
    return serverError(res);
  }
});

module.exports = router;
