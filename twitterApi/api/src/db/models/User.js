const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, minlength: 8 },
  apiKey: { type: String, unique: true, sparse: true },
  apiKeyHash: { type: String, unique: true, sparse: true, index: true },
  apiKeyEncrypted: { type: String },
  credits: { type: Number, default: 10000 },
  totalSpent: { type: Number, default: 0 },
  plan: { type: String, enum: ['free', 'starter', 'pro', 'enterprise'], default: 'free' },
  emailVerified: { type: Boolean, default: false },
  passwordChangedAt: { type: Date },
  isAdmin: { type: Boolean, default: false },
  isActive: { type: Boolean, default: true },
  isSuspended: { type: Boolean, default: false },
  suspendedReason: { type: String, default: '' },
  rateLimitOverride: { type: Number, default: null },
  tierSpentOverride: { type: Number, default: null },  // pretend totalSpent = $X for tier lookup
  refreshTokenHash: { type: String, default: null },
  lastUsedAt: { type: Date },
}, {
  timestamps: true,
});

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  this.passwordChangedAt = new Date();
  next();
});

userSchema.methods.comparePassword = function (candidate) {
  return bcrypt.compare(candidate, this.password);
};

userSchema.methods.toSafeObject = function () {
  // Decrypt key for display if encrypted version exists, else show plaintext
  let displayKey = this.apiKey;
  if (this.apiKeyEncrypted) {
    try {
      const { decryptApiKey } = require('../utils/helpers');
      displayKey = decryptApiKey(this.apiKeyEncrypted) || this.apiKey;
    } catch { /* fallback to plaintext */ }
  }
  const { getRateTier } = require('../../config');
  const effectiveSpent = this.tierSpentOverride || this.totalSpent || 0;
  const tier = getRateTier(effectiveSpent);
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    emailVerified: this.emailVerified || false,
    apiKey: displayKey,
    credits: this.credits,
    totalSpent: this.totalSpent || 0,
    rateLimit: this.rateLimitOverride || tier.rateLimit,
    burst: tier.burst,
    concurrent: tier.concurrent,
    plan: this.plan,
    createdAt: this.createdAt,
    lastUsedAt: this.lastUsedAt,
    isAdmin: this.isAdmin || false,
  };
};

module.exports = mongoose.model('User', userSchema, 'users');
