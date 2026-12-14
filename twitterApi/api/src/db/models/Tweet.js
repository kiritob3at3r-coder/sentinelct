const mongoose = require('mongoose');

const tweetSchema = new mongoose.Schema({
  tweetId: { type: String, unique: true, index: true },
  authorId: String,
  authorUsername: String,
  type: { type: String, enum: ['tweet', 'retweet', 'quote', 'reply'] },
  content: String,

  media: [{
    type: { type: String },
    url: String,
    thumbnailUrl: String,
  }],

  urls: [{
    url: String,
    expandedUrl: String,
    displayUrl: String,
  }],

  hashtags: [String],
  mentions: [String],

  engagement: {
    likes: Number,
    retweets: Number,
    replies: Number,
    quotes: Number,
    views: Number,
    bookmarks: Number,
  },

  inReplyToTweetId: String,
  inReplyToUserId: String,
  inReplyToUsername: String,
  conversationId: String,
  quotedTweetId: String,
  quotedUsername: String,
  quotedContent: String,
  retweetedTweetId: String,
  retweetedUsername: String,

  lang: String,
  source: String,

  isDeleted: { type: Boolean, default: false },
  deletedAt: Date,

  detectedAt: Date,
  tweetCreatedAt: Date,
  latencyMs: Number,
}, {
  timestamps: true,
});

tweetSchema.index({ authorUsername: 1, tweetCreatedAt: -1 });
tweetSchema.index({ createdAt: 1 }, { expireAfterSeconds: 86400 }); // 24 hour TTL

module.exports = mongoose.model('Tweet', tweetSchema, 'tweets');
