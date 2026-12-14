const mongoose = require('mongoose');

const tgTrackedAccountSchema = new mongoose.Schema({
  telegramUserId: { type: Number, required: true, index: true },
  twitterUsername: { type: String, required: true, lowercase: true },
  twitterId:      { type: String, default: null },
  displayName:    { type: String, default: '' },
  isActive:       { type: Boolean, default: true },
  alertCount:     { type: Number, default: 0 },
  lastPinnedTweetId: { type: String, default: null },
  addedAt:        { type: Date, default: Date.now },
  lastAlertAt:    { type: Date, default: null },

  // Per-account notification overrides (null = use global setting)
  notify_tweets:          { type: Boolean, default: null },
  notify_retweets:        { type: Boolean, default: null },
  notify_quotes:          { type: Boolean, default: null },
  notify_replies:         { type: Boolean, default: null },
  notify_deleted:         { type: Boolean, default: null },
  notify_photos:          { type: Boolean, default: null },
  notify_videos:          { type: Boolean, default: null },
  notify_contracts:       { type: Boolean, default: null },
  notify_profileChanges:  { type: Boolean, default: null },
  notify_suspensions:     { type: Boolean, default: null },
  notify_pinChanges:      { type: Boolean, default: null },
  notify_narrativePumps:  { type: Boolean, default: null },
}, {
  timestamps: true,
  collection: 'tg_tracked_accounts',
});

// Unique compound — one user can only track each username once
tgTrackedAccountSchema.index({ telegramUserId: 1, twitterUsername: 1 }, { unique: true });
// Find all users tracking a specific username
tgTrackedAccountSchema.index({ twitterUsername: 1 });
// Count active per user
tgTrackedAccountSchema.index({ telegramUserId: 1, isActive: 1 });
// Username resolver: distinct active usernames
tgTrackedAccountSchema.index({ isActive: 1, twitterUsername: 1 });

module.exports = mongoose.model('TgTrackedAccount', tgTrackedAccountSchema);
