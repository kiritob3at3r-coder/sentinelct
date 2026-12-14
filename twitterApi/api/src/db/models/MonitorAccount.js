const mongoose = require('mongoose');

const monitorAccountSchema = new mongoose.Schema({
  username: { type: String, unique: true, index: true },
  twitterId: String,
  displayName: String,
  profileImageUrl: String,
  followerCount: Number,

  subscribers: [{
    connectionId: String,
    apiKeyId: { type: mongoose.Schema.Types.ObjectId, ref: 'ApiKey' },
    addedAt: { type: Date, default: Date.now },
  }],
  subscriberCount: { type: Number, default: 0 },

  source: { type: String, enum: ['admin', 'stream'], default: 'admin' },

  listId: String,
  listType: { type: String, enum: ['hot', 'standard'] },

  lastTweetId: String,
  lastCheckedAt: Date,

  lastProfileHash: String,
  lastProfileCheckAt: Date,

  isActive: { type: Boolean, default: true },
}, {
  timestamps: true,
});

module.exports = mongoose.model('MonitorAccount', monitorAccountSchema, 'monitor_accounts');
