// MongoDB initialization — creates indexes for all collections
db = db.getSiblingDB('twitterapi');

// Tweets
db.tweets.createIndex({ "tweetId": 1 }, { unique: true });
db.tweets.createIndex({ "authorUsername": 1, "tweetCreatedAt": -1 });
db.tweets.createIndex({ "createdAt": 1 }, { expireAfterSeconds: 86400 }); // 24 hour TTL

// User cache
db.user_cache.createIndex({ "username": 1 }, { unique: true });
db.user_cache.createIndex({ "userId": 1 });
db.user_cache.createIndex({ "expiresAt": 1 }, { expireAfterSeconds: 0 });

// API keys
db.api_keys.createIndex({ "key": 1 }, { unique: true });
db.api_keys.createIndex({ "ownerEmail": 1 });

// Usage logs
db.usage_logs.createIndex({ "apiKeyId": 1, "createdAt": -1 });
db.usage_logs.createIndex({ "createdAt": 1 }, { expireAfterSeconds: 7776000 }); // 90 day TTL

// Scrape requests
db.scrape_requests.createIndex({ "requestId": 1 }, { unique: true });
db.scrape_requests.createIndex({ "status": 1 });
db.scrape_requests.createIndex({ "createdAt": 1 }, { expireAfterSeconds: 300 }); // 5 min TTL

// Monitor accounts
db.monitor_accounts.createIndex({ "username": 1 }, { unique: true });
db.monitor_accounts.createIndex({ "listId": 1 });

// Twitter lists
db.twitter_lists.createIndex({ "listId": 1 }, { unique: true });

// Twitter accounts
db.twitter_accounts.createIndex({ "username": 1 }, { unique: true });

// Proxies
db.proxies.createIndex({ "proxyUrl": 1 }, { unique: true });
db.proxies.createIndex({ "ip": 1 });

print("MongoDB indexes created successfully");
