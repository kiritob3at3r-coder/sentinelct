const mongoose = require('mongoose');

const userCacheSchema = new mongoose.Schema({
  userId: String,
  username: { type: String, unique: true, index: true },
  name: String,
  description: String,
  location: String,
  url: String,
  profileImageUrl: String,
  profileBannerUrl: String,
  isVerified: Boolean,
  isBlueVerified: Boolean,
  verifiedType: String,
  followers: Number,
  following: Number,
  tweets: Number,
  likes: Number,
  listed: Number,
  media: Number,
  joinedAt: Date,
  cachedAt: { type: Date, default: Date.now },
  expiresAt: { type: Date },
});

userCacheSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('UserCache', userCacheSchema, 'user_cache');
