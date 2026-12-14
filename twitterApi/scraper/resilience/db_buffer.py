"""Redis buffer for tweets when MongoDB is unreachable."""
import asyncio
import json
import logging
from datetime import datetime

from cache import get_redis
from config import REDIS_PREFIX

logger = logging.getLogger("scraper.resilience.db_buffer")

BUFFER_KEY = f"{REDIS_PREFIX}tweet_buffer"
MAX_BUFFER_SIZE = 10000


class DbBuffer:
    """Buffer tweets in Redis when MongoDB is down, drain when it recovers."""

    def __init__(self, db, alerter=None):
        self.db = db
        self.alerter = alerter
        self._mongo_healthy = True
        self._alerted = False

    async def check_mongo(self) -> bool:
        try:
            await self.db.command("ping")
            if not self._mongo_healthy:
                self._mongo_healthy = True
                self._alerted = False
                buffered = await self._buffer_size()
                logger.info(f"MongoDB recovered. {buffered} tweets buffered.")
                if self.alerter and buffered > 0:
                    await self.alerter.alert_mongodb_recovered(buffered)
                asyncio.create_task(self.drain_buffer())
            return True
        except Exception:
            if self._mongo_healthy:
                self._mongo_healthy = False
                logger.error("MongoDB unreachable! Buffering in Redis.")
                if self.alerter and not self._alerted:
                    self._alerted = True
                    await self.alerter.alert_mongodb_down()
            return False

    async def buffer_tweet(self, tweet: dict) -> bool:
        try:
            r = await get_redis()
            size = await r.llen(BUFFER_KEY)
            if size >= MAX_BUFFER_SIZE:
                await r.rpop(BUFFER_KEY)
            await r.lpush(BUFFER_KEY, json.dumps(tweet, default=str))
            return True
        except Exception as e:
            logger.error(f"Failed to buffer tweet: {e}")
            return False

    async def drain_buffer(self):
        try:
            r = await get_redis()
            count = 0
            while True:
                data = await r.rpop(BUFFER_KEY)
                if not data:
                    break
                tweet = json.loads(data)
                tweet_id = tweet.get("tweetId")
                if not tweet_id:
                    continue
                try:
                    await self.db["tweets"].update_one(
                        {"tweetId": tweet_id},
                        {"$set": tweet, "$setOnInsert": {"createdAt": datetime.utcnow()}},
                        upsert=True,
                    )
                    count += 1
                except Exception as e:
                    if "duplicate key" not in str(e).lower():
                        logger.error(f"Failed to insert buffered tweet {tweet_id}: {e}")
                        await r.lpush(BUFFER_KEY, data)
                        break
            if count:
                logger.info(f"Drained {count} tweets from buffer")
        except Exception as e:
            logger.error(f"Buffer drain failed: {e}")

    async def _buffer_size(self) -> int:
        try:
            r = await get_redis()
            return await r.llen(BUFFER_KEY)
        except Exception:
            return 0

    @property
    def is_mongo_healthy(self) -> bool:
        return self._mongo_healthy

    async def start_health_check(self, interval: int = 60):
        while True:
            try:
                await self.check_mongo()
                await asyncio.sleep(interval)
            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"DB health check error: {e}")
                await asyncio.sleep(10)
