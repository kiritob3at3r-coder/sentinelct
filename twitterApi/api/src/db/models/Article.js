const mongoose = require('mongoose');

const articleSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true },
    excerpt: { type: String, required: true, maxlength: 300 },
    content: { type: String, required: true },
    coverImage: { type: String, default: '' },
    category: {
      type: String,
      enum: ['crypto', 'markets', 'twitter', 'ai', 'analysis'],
      default: 'crypto',
    },
    tags: [{ type: String }],
    author: { type: String, default: 'SentinelCT Research' },

    // SEO
    metaTitle: { type: String, default: '' },
    metaDescription: { type: String, default: '' },
    ogImage: { type: String, default: '' },

    isPublished: { type: Boolean, default: false },
    publishedAt: { type: Date },
  },
  { timestamps: true, collection: 'articles' },
);

// Text index for search
articleSchema.index({ title: 'text', excerpt: 'text', tags: 'text' });

module.exports = mongoose.model('Article', articleSchema);
