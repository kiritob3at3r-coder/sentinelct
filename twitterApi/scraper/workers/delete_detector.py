"""Detect deleted tweets by re-checking recent tweets."""
import asyncio
import logging
import random
from datetime import datetime, timedelta

from twitter.client import TwitterGraphQLClient
from twitter import endpoints, parser
from cache import publish_deleted_tweet

logger = logging.getLogger("scraper.delete_detector")


class DeleteDetector:
    """Periodically checks if recent tweets have been deleted."""

    def __init__(self, client: TwitterGraphQLClient, db):
        self.client = client
        self.db = db
        self._running = False

    async def start(self, check_interval: int = 300):
        """Start the delete detector. Checks every check_interval seconds."""
        self._running = True
        logger.info("Delete detector starting...")

        while self._running:
            try:
                await self._check_recent_tweets()
                await asyncio.sleep(check_interval)
            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"Delete detector error: {e}")
                await asyncio.sleep(30)

    async def stop(self):
        self._running = False

    async def _check_recent_tweets(self):
        """Check the most recent tweets that aren't already marked deleted."""
        cutoff = datetime.utcnow() - timedelta(minutes=30)
        cursor = self.db["tweets"].find(
            {
                "isDeleted": False,
                "detectedAt": {"$gte": cutoff},
            },
            {"tweetId": 1, "content": 1, "authorUsername": 1},
        ).sort("detectedAt", -1).limit(100)

        tweets_to_check = await cursor.to_list(length=100)
        if not tweets_to_check:
            return

        deleted_count = 0
        for tweet_doc in tweets_to_check:
            tweet_id = tweet_doc["tweetId"]
            try:
                op, variables, features = endpoints.tweet_result_by_rest_id(tweet_id)
                result = await self.client.request(
                    op, variables, features, pool_type="utility"
                )
                tweet_data = result.get("data", {}).get("tweetResult", {}).get("result", {})
                typename = tweet_data.get("__typename", "")

                if typename == "TweetTombstone" or not tweet_data:
                    # Tweet is deleted
                    await self.db["tweets"].update_one(
                        {"tweetId": tweet_id},
                        {"$set": {"isDeleted": True, "deletedAt": datetime.utcnow()}},
                    )
                    await publish_deleted_tweet({
                        "tweetId": tweet_id,
                        "authorUsername": tweet_doc.get("authorUsername", ""),
                        "content": tweet_doc.get("content", ""),
                    })
                    deleted_count += 1

            except Exception:
                pass  # Network errors are expected; skip and continue

            # Jittered delay between checks
            await asyncio.sleep(random.uniform(0.5, 1.5))

        if deleted_count:
            logger.info(f"Detected {deleted_count} deleted tweets")
