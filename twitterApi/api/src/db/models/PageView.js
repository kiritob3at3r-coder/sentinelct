const mongoose = require('mongoose');

const pageViewSchema = new mongoose.Schema({
  path: { type: String, required: true },
  referrer: { type: String, default: '' },
  source: { type: String, enum: ['direct', 'organic', 'social', 'referral', 'email', 'paid'], default: 'direct' },
  medium: { type: String, default: '' },
  campaign: { type: String, default: '' },
  domain: { type: String, default: '' },
  device: { type: String, enum: ['desktop', 'mobile', 'tablet'], default: 'desktop' },
  browser: { type: String, default: 'Unknown' },
  os: { type: String, default: 'Unknown' },
  visitorId: { type: String, required: true },
  sessionId: { type: String, default: '' },
  isNewVisitor: { type: Boolean, default: true },
  timestamp: { type: Date, default: Date.now },
});

pageViewSchema.index({ visitorId: 1 });
pageViewSchema.index({ path: 1, timestamp: -1 });
pageViewSchema.index({ source: 1, timestamp: -1 });
pageViewSchema.index({ timestamp: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 }); // 90-day TTL

module.exports = mongoose.model('PageView', pageViewSchema, 'page_views');
