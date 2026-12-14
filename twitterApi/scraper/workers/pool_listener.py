"""Redis pub/sub listener that hot-reloads account pool changes."""
import asyncio
import json
import logging

from cache import get_redis
from config import REDIS_PREFIX

logger = logging.getLogger("scraper.pool_listener")


class PoolListener:
    """Subscribes to Redis for account add/remove events and updates the pool."""

    def __init__(self, pool):
        self.pool = pool
        self._running = False

    async def start(self):
        self._running = True
        logger.info("Pool listener starting...")

        while self._running:
            try:
                redis = await get_redis()
                pubsub = redis.pubsub()
                await pubsub.subscribe(f"{REDIS_PREFIX}account_pool")
                logger.info(f"Subscribed to {REDIS_PREFIX}account_pool")

                while self._running:
                    msg = await pubsub.get_message(
                        ignore_subscribe_messages=True, timeout=1.0,
                    )
                    if msg and msg["type"] == "message":
                        try:
                            data = json.loads(msg["data"])
                            action = data.get("action")
                            username = data.get("username")

                            if not username:
                                continue

                            if action == "add":
                                await self.pool.add_account(username)
                            elif action == "remove":
                                await self.pool.remove_account(username)
                            else:
                                logger.warning(f"Unknown pool action: {action}")
                        except json.JSONDecodeError:
                            logger.warning(f"Invalid JSON in pool message: {msg['data']}")

                await pubsub.unsubscribe()

            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"Pool listener error: {e}, reconnecting in 5s...")
                await asyncio.sleep(5)
