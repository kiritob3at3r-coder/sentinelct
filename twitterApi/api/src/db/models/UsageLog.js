const mongoose = require('mongoose');

const usageLogSchema = new mongoose.Schema({
  apiKeyId: { type: mongoose.Schema.Types.ObjectId, ref: 'ApiKey', index: true },
  endpoint: String,
  method: String,
  params: mongoose.Schema.Types.Mixed,

  creditsCharged: { type: Number, default: 0 },
  resultCount: { type: Number, default: 0 },

  responseTime: Number,
  statusCode: Number,
  errorCode: String,

  ip: String,
  userAgent: String,

  createdAt: { type: Date, default: Date.now },
});

// TTL index: auto-delete after 90 days
usageLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 7776000 });

module.exports = mongoose.model('UsageLog', usageLogSchema, 'usage_logs');
