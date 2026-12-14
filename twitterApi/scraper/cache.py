"""Redis pub/sub and cache helpers for the scraper service."""
import json
import logging

import redis.asyncio as aioredis

from config import REDIS_URL, REDIS_PREFIX

logger = logging.getLogger("scraper.cache")

_redis = None


async def get_redis():
    """Get the Redis client instance."""
    global _redis
    if _redis is None:
        _redis = aioredis.from_url(REDIS_URL, decode_responses=True)
        logger.info("Connected to Redis")
    return _redis


async def close_redis():
    """Close Redis connection."""
    global _redis
    if _redis:
        await _redis.close()
        _redis = None
        logger.info("Closed Redis connection")


async def publish_new_tweet(tweet: dict):
    """Publish a new tweet to Redis pub/sub."""
    r = await get_redis()
    channel = f"{REDIS_PREFIX}new_tweet"
    await r.publish(channel, json.dumps(tweet, default=str))


async def publish_deleted_tweet(tweet_data: dict):
    """Publish a deleted tweet notification."""
    r = await get_redis()
    channel = f"{REDIS_PREFIX}deleted_tweet"
    await r.publish(channel, json.dumps(tweet_data, default=str))


async def publish_profile_change(change_data: dict):
    """Publish a profile change notification."""
    r = await get_redis()
    channel = f"{REDIS_PREFIX}profile_change"
    await r.publish(channel, json.dumps(change_data, default=str))


async def publish_account_suspended(data: dict):
    """Publish an account suspension/deactivation notification."""
    r = await get_redis()
    channel = f"{REDIS_PREFIX}account_suspended"
    await r.publish(channel, json.dumps(data, default=str))


async def publish_pin_changed(data: dict):
    """Publish a pinned tweet change notification."""
    r = await get_redis()
    channel = f"{REDIS_PREFIX}pin_changed"
    await r.publish(channel, json.dumps(data, default=str))


async def notify_scrape_complete(request_id: str):
    """Notify that a scrape request has been completed."""
    r = await get_redis()
    channel = f"{REDIS_PREFIX}scrape_complete:{request_id}"
    await r.publish(channel, "done")


async def set_cache(key: str, value: dict, ttl: int):
    """Set a cache entry in Redis."""
    r = await get_redis()
    full_key = f"{REDIS_PREFIX}cache:{key}"
    await r.setex(full_key, ttl, json.dumps(value, default=str))


async def get_cache(key: str) -> dict | None:
    """Get a cache entry from Redis."""
    r = await get_redis()
    full_key = f"{REDIS_PREFIX}cache:{key}"
    data = await r.get(full_key)
    if data:
        return json.loads(data)
    return None
