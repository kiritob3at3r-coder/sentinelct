const mongoose = require('mongoose');

const siteSettingsSchema = new mongoose.Schema({
  _id: { type: String, required: true }, // e.g. "seo"
  defaultTitle: { type: String, default: '' },
  defaultDescription: { type: String, default: '' },
  defaultKeywords: { type: String, default: '' },
  defaultOgImage: { type: String, default: '' },
  googleVerification: { type: String, default: '' },
  bingVerification: { type: String, default: '' },
  customHeadTags: { type: String, default: '' },
  robotsTxt: { type: String, default: '' },
  updatedAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('SiteSettings', siteSettingsSchema, 'site_settings');
