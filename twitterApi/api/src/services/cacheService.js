const UserCache = require('../db/models/UserCache');
const Tweet = require('../db/models/Tweet');
const config = require('../config');

/**
 * Check MongoDB cache before triggering a scrape.
 */
async function getCachedUser(username) {
  const cached = await UserCache.findOne({
    username: username.toLowerCase(),
    cachedAt: { $gte: new Date(Date.now() - config.CACHE_TTL.user * 1000) },
  });
  return cached ? cached.toObject() : null;
}

async function getCachedUserById(userId) {
  const cached = await UserCache.findOne({
    userId,
    cachedAt: { $gte: new Date(Date.now() - config.CACHE_TTL.user * 1000) },
  });
  return cached ? cached.toObject() : null;
}

async function getCachedTweet(tweetId) {
  const cached = await Tweet.findOne({
    tweetId,
    createdAt: { $gte: new Date(Date.now() - config.CACHE_TTL.tweet * 1000) },
  });
  return cached ? cached.toObject() : null;
}

async function getRecentTweets(username, limit = 20) {
  const tweets = await Tweet.find({
    authorUsername: { $regex: new RegExp(`^${username}$`, 'i') },
    isDeleted: false,
  })
    .sort({ tweetCreatedAt: -1 })
    .limit(limit)
    .lean();

  return tweets.length > 0 ? tweets : null;
}

/**
 * Stale cache functions — ignore TTL, return any cached data.
 * Used as fallback when the system is under load (flood protection).
 */
async function getStaleCachedUser(username) {
  const cached = await UserCache.findOne({ username: username.toLowerCase() })
    .sort({ cachedAt: -1 }).lean();
  if (!cached) return null;
  const ageSeconds = Math.floor((Date.now() - new Date(cached.cachedAt).getTime()) / 1000);
  return { data: cached, cacheAge: ageSeconds };
}

async function getStaleCachedUserById(userId) {
  const cached = await UserCache.findOne({ userId }).sort({ cachedAt: -1 }).lean();
  if (!cached) return null;
  const ageSeconds = Math.floor((Date.now() - new Date(cached.cachedAt).getTime()) / 1000);
  return { data: cached, cacheAge: ageSeconds };
}

async function getStaleCachedTweet(tweetId) {
  const cached = await Tweet.findOne({ tweetId }).sort({ createdAt: -1 }).lean();
  if (!cached) return null;
  const ageSeconds = Math.floor((Date.now() - new Date(cached.createdAt).getTime()) / 1000);
  return { data: cached, cacheAge: ageSeconds };
}

async function getStaleRecentTweets(username, limit = 20) {
  const tweets = await Tweet.find({
    authorUsername: { $regex: new RegExp(`^${username}$`, 'i') },
    isDeleted: false,
  })
    .sort({ tweetCreatedAt: -1 })
    .limit(limit)
    .lean();
  if (!tweets.length) return null;
  const oldest = tweets[tweets.length - 1];
  const ageSeconds = Math.floor((Date.now() - new Date(oldest.createdAt).getTime()) / 1000);
  return { data: tweets, cacheAge: ageSeconds };
}

module.exports = {
  getCachedUser, getCachedUserById, getCachedTweet, getRecentTweets,
  getStaleCachedUser, getStaleCachedUserById, getStaleCachedTweet, getStaleRecentTweets,
};
