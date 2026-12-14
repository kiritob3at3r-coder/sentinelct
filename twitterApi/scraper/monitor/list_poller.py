"""Poll list timelines — each list polled by its OWNER account at 2s intervals."""
import asyncio
import logging
import random
import time
from datetime import datetime

from twitter.client import TwitterGraphQLClient, TwitterAPIError
from twitter import endpoints
from twitter.parser import parse_list_timeline
from monitor.list_manager import ListManager
from cache import publish_new_tweet

logger = logging.getLogger("scraper.list_poller")

POLL_INTERVAL = 1  # seconds between polls for each list
ERROR_BACKOFF_STEP = 3  # seconds added per consecutive failure
ERROR_BACKOFF_MAX = 300  # 5 minutes max backoff → account likely suspended


class ListPoller:
    """Polls Twitter List timelines using owner accounts.

    Each list gets its own independent async task, all polling in parallel.
    Each list is polled by its OWNER polling account — NOT random pool rotation.
    With 100 lists on 100 accounts, all lists polled every ~2 seconds.
    """

    def __init__(self, client: TwitterGraphQLClient, db, pool, list_manager: ListManager):
        self.client = client
        self.db = db
        self.pool = pool
        self.list_manager = list_manager
        self._running = False
        self._seen_tweet_ids = set()
        self._tasks = []
        self._active_list_ids = set()  # track which lists have running tasks

    async def start(self):
        """Start parallel polling — one async task per list."""
        self._running = True
        self._tasks = []
        self._active_list_ids = set()

        all_lists = await self.list_manager.get_active_lists()
        lists = [l for l in all_lists if l.get("memberCount", 0) > 0 or len(l.get("members", [])) > 0]
        if not lists:
            logger.info("No lists with members to poll, waiting... (%d empty lists skipped)", len(all_lists))
        else:
            logger.info(f"Starting parallel polling for {len(lists)} lists ({len(all_lists) - len(lists)} empty lists skipped)")
            for list_doc in lists:
                list_id = list_doc.get("listId") or list_doc.get("list_id")
                if list_id:
                    self._active_list_ids.add(list_id)
                    task = asyncio.create_task(
                        self._poll_loop(list_doc), name=f"poll_{list_id}"
                    )
                    self._tasks.append(task)

        # Refresh task: checks for new/removed lists every 5 minutes
        refresh_task = asyncio.create_task(
            self._refresh_lists_loop(), name="poll_refresh"
        )
        self._tasks.append(refresh_task)

        try:
            await asyncio.gather(*self._tasks, return_exceptions=True)
        except asyncio.CancelledError:
            pass

    async def _poll_loop(self, list_doc):
        """Independent polling loop for ONE list."""
        list_id = list_doc.get("listId") or list_doc.get("list_id")
        owner = list_doc.get("ownerUsername") or list_doc.get("owner")
        logger.info(f"Poll loop started for list {list_id} (owner: @{owner})")

        consecutive_errors = 0
        while self._running:
            try:
                await self._poll_list(list_doc)
                consecutive_errors = 0
            except asyncio.CancelledError:
                break
            except TwitterAPIError as e:
                if e.status_code == 503:
                    # Twitter server issue — short backoff, don't count as account error
                    await asyncio.sleep(5 + random.uniform(0, 3))
                    continue
                consecutive_errors += 1
                backoff = min(consecutive_errors * ERROR_BACKOFF_STEP, ERROR_BACKOFF_MAX)
                if backoff >= ERROR_BACKOFF_MAX:
                    logger.error(f"List {list_id} (@{owner}): {consecutive_errors} consecutive failures, account likely suspended/broken")
                else:
                    logger.warning(f"Poll error for list {list_id} (@{owner}), retry in {backoff}s: {e}")
                await asyncio.sleep(backoff)
                continue
            except Exception as e:
                consecutive_errors += 1
                backoff = min(consecutive_errors * ERROR_BACKOFF_STEP, ERROR_BACKOFF_MAX)
                if backoff >= ERROR_BACKOFF_MAX:
                    logger.error(f"List {list_id} (@{owner}): {consecutive_errors} consecutive failures, account likely suspended/broken")
                else:
                    logger.warning(f"Poll error for list {list_id} (@{owner}), retry in {backoff}s: {e}")
                await asyncio.sleep(backoff)
                continue
            await asyncio.sleep(POLL_INTERVAL + random.uniform(0, 0.5))

    async def _refresh_lists_loop(self):
        """Every 5 minutes, check for new/removed lists and adjust tasks."""
        while self._running:
            await asyncio.sleep(300)
            if not self._running:
                break
            try:
                all_current = await self.list_manager.get_active_lists()
                current_lists = [l for l in all_current if l.get("memberCount", 0) > 0 or len(l.get("members", [])) > 0]
                current_ids = set()
                for ld in current_lists:
                    lid = ld.get("listId") or ld.get("list_id")
                    if lid:
                        current_ids.add(lid)

                # Start tasks for new lists
                new_ids = current_ids - self._active_list_ids
                for ld in current_lists:
                    lid = ld.get("listId") or ld.get("list_id")
                    if lid in new_ids:
                        self._active_list_ids.add(lid)
                        task = asyncio.create_task(
                            self._poll_loop(ld), name=f"poll_{lid}"
                        )
                        self._tasks.append(task)
                        logger.info(f"Started poll loop for new list {lid}")

                if new_ids:
                    logger.info(f"Lists refresh: added {len(new_ids)} new lists")
                logger.info(
                    f"Lists refresh: {len(current_ids)} active lists, "
                    f"{len(self._active_list_ids)} poll loops running"
                )
            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"Lists refresh error: {e}")

    async def stop(self):
        self._running = False
        for task in self._tasks:
            task.cancel()
        if self._tasks:
            await asyncio.gather(*self._tasks, return_exceptions=True)
        self._tasks = []

    async def _poll_list(self, list_doc: dict):
        """Poll a single list using its OWNER account."""
        list_id = list_doc["listId"]
        owner_username = list_doc.get("ownerUsername")

        if not owner_username:
            logger.warning(f"List {list_id} has no ownerUsername, skipping")
            return

        # Get the owner account from the pool
        owner_account = self.pool.get_account_by_username(owner_username)
        if not owner_account:
            logger.warning(f"Owner @{owner_username} not found in pool for list {list_id}")
            return

        # Auto-reset resting accounts whose rest period has expired
        if owner_account.get("status") == "resting" and owner_account.get("restingUntil") and owner_account["restingUntil"] <= time.time():
            owner_account["status"] = "active"
            owner_account["restingUntil"] = None
            owner_account["consecutiveErrors"] = 0
            logger.info(f"Owner @{owner_username} rest period expired, re-activated")

        if owner_account.get("status") != "active":
            # Sleep until rest period expires instead of logging every second
            resting_until = owner_account.get("restingUntil")
            if resting_until and owner_account.get("status") == "resting":
                wait_secs = max(0, resting_until - time.time())
                if wait_secs > 0:
                    logger.info(f"Owner @{owner_username} is resting, sleeping {wait_secs:.0f}s for list {list_id}")
                    await asyncio.sleep(wait_secs)
                    return  # will re-check on next loop iteration
            else:
                logger.warning(f"Owner @{owner_username} is {owner_account.get('status')}, skipping list {list_id}")
            return

        try:
            op, variables, features = endpoints.list_latest_tweets(list_id, count=20)

            # Use request_with_account to ensure we use the OWNER
            result = await self.client.request_with_account(
                owner_account, op, variables, features
            )

            tweets, _ = parse_list_timeline(result)

            if not tweets:
                return

            new_count = 0
            last_tweet_id = list_doc.get("lastTweetId")
            newest_id = last_tweet_id

            for tweet in tweets:
                tweet_id = tweet["tweetId"]

                # Skip already seen
                if tweet_id in self._seen_tweet_ids:
                    continue

                # Skip older than last known
                if last_tweet_id and int(tweet_id) <= int(last_tweet_id):
                    continue

                # Track newest
                if newest_id is None or int(tweet_id) > int(newest_id):
                    newest_id = tweet_id

                tweet["detectedAt"] = datetime.utcnow()
                tweet["isDeleted"] = False

                # Upsert to MongoDB
                try:
                    await self.db["tweets"].update_one(
                        {"tweetId": tweet_id},
                        {
                            "$set": tweet,
                            "$setOnInsert": {"createdAt": datetime.utcnow()},
                        },
                        upsert=True,
                    )
                    self._seen_tweet_ids.add(tweet_id)
                    new_count += 1

                    # Publish to Redis for WebSocket clients
                    await publish_new_tweet(tweet)

                except Exception as e:
                    if "duplicate key" not in str(e).lower():
                        logger.error(f"Failed to store tweet {tweet_id}: {e}")

            # Update list polling state
            if newest_id and newest_id != last_tweet_id:
                await self.list_manager.update_last_polled(list_id, newest_id)

            if new_count:
                logger.info(f"List {list_id} (@{owner_username}): {new_count} new tweets")

            # Prune seen set to prevent memory growth
            if len(self._seen_tweet_ids) > 50000:
                self._seen_tweet_ids = set(list(self._seen_tweet_ids)[-25000:])

        except TwitterAPIError as e:
            if e.status_code == 429:
                logger.warning(f"Rate limited polling list {list_id} (@{owner_username})")
            else:
                logger.error(f"Failed to poll list {list_id} (@{owner_username}): {e}")
        except Exception as e:
            logger.error(f"Failed to poll list {list_id}: {e}")
