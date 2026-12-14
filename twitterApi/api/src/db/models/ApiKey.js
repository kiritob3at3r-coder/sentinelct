const mongoose = require('mongoose');

const apiKeySchema = new mongoose.Schema({
  key: { type: String, unique: true, sparse: true, index: true },
  keyHash: { type: String, unique: true, sparse: true, index: true },
  keyEncrypted: { type: String },
  name: { type: String, default: '' },
  ownerEmail: { type: String, default: '' },
  plan: { type: String, enum: ['free', 'starter', 'pro', 'enterprise', 'internal'], default: 'free' },
  isInternal: { type: Boolean, default: false },

  credits: { type: Number, default: 100 },
  creditsMonthly: { type: Number, default: 100 },
  creditsUsedThisMonth: { type: Number, default: 0 },
  billingCycleStart: { type: Date, default: Date.now },

  rateLimitOverride: { type: Number, default: null },

  monitorLimit: { type: Number, default: 5 },
  monitoredCount: { type: Number, default: 0 },

  allowedDomains: [String],
  allowedIPs: [String],

  isActive: { type: Boolean, default: true },
  isSuspended: { type: Boolean, default: false },
  suspendedReason: { type: String, default: '' },

  lastUsedAt: { type: Date },
  totalRequests: { type: Number, default: 0 },
}, {
  timestamps: true,
});

module.exports = mongoose.model('ApiKey', apiKeySchema, 'api_keys');
