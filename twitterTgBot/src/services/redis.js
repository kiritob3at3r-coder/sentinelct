const Redis = require('ioredis');
const config = require('../config');
const log = require('../utils/logger')('Redis');

let _redis = null;

async function initRedis() {
  if (_redis) return _redis;
  _redis = new Redis(config.REDIS_URL, {
    maxRetriesPerRequest: 3,
    lazyConnect: true,
  });
  _redis.on('error', (err) => log.error('Redis cache error', { error: err.message }));
  await _redis.connect();
  log.info('Redis connected (cache client)');
  return _redis;
}

function getRedis() {
  return _redis;
}

module.exports = { initRedis, getRedis };
