"""List member drip queue — rate-limited ListAddMember/ListRemoveMember processing."""
import asyncio
import logging
import time
from datetime import datetime
from collections import defaultdict

from twitter.client import TwitterGraphQLClient
from twitter import endpoints
from monitor.list_manager import ListManager

logger = logging.getLogger("scraper.drip_worker")

# Rate limits for list membership operations
MAX_PER_15MIN = 30   # per list-owner account
MAX_PER_MIN = 5      # per list-owner account


class DripWorker:
    """Processes list_member_queue at a safe rate per list-owner account."""

    def __init__(self, client: TwitterGraphQLClient, db, pool, list_manager: ListManager):
        self.client = client
        self.db = db
        self.pool = pool
        self.list_manager = list_manager
        self._running = False
        # Track per-account: {owner_username: [timestamps]}
        self._owner_history = defaultdict(list)

    async def start(self):
        """Process drip queue continuously."""
        self._running = True
        logger.info("Drip worker started")

        while self._running:
            try:
                processed = await self._process_batch()
                if not processed:
                    await asyncio.sleep(5)  # Nothing to process, wait
            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"Drip worker error: {e}")
                await asyncio.sleep(10)

    async def stop(self):
        self._running = False

    async def enqueue(self, username: str, twitter_id: str, list_id: str,
                      action: str = "add", requested_by: str = "admin"):
        """Add an item to the drip queue."""
        await self.db["list_member_queue"].update_one(
            {"twitterUsername": username, "targetListId": list_id, "action": action, "status": "pending"},
            {
                "$setOnInsert": {
                    "twitterUsername": username,
                    "twitterId": twitter_id,
                    "targetListId": list_id,
                    "action": action,
                    "status": "pending",
                    "requestedBy": requested_by,
                    "createdAt": datetime.utcnow(),
                }
            },
            upsert=True,
        )

    def _can_process(self, owner_username: str) -> bool:
        """Check if owner account is under rate limits."""
        now = time.time()
        history = self._owner_history[owner_username]
        # Prune old entries
        history[:] = [t for t in history if t > now - 900]

        if len(history) >= MAX_PER_15MIN:
            return False

        # Check per-minute limit
        recent = [t for t in history if t > now - 60]
        if len(recent) >= MAX_PER_MIN:
            return False

        return True

    async def _process_batch(self) -> int:
        """Process pending queue items, respecting per-owner rate limits."""
        pending = await self.db["list_member_queue"].find(
            {"status": "pending"}
        ).sort("createdAt", 1).limit(20).to_list(length=20)

        if not pending:
            return 0

        processed = 0
        for item in pending:
            list_id = item["targetListId"]
            # Look up the list owner
            list_doc = await self.list_manager.get_list_by_id(list_id)
            if not list_doc:
                await self._mark_failed(item["_id"], "List not found")
                continue

            owner_username = list_doc.get("ownerUsername")
            if not owner_username:
                await self._mark_failed(item["_id"], "No list owner")
                continue

            if not self._can_process(owner_username):
                continue  # Skip this item, try next (different owner might be fine)

            owner_account = self.pool.get_account_by_username(owner_username)
            if not owner_account:
                await self._mark_failed(item["_id"], f"Owner @{owner_username} not in pool")
                continue

            # Mark as processing
            await self.db["list_member_queue"].update_one(
                {"_id": item["_id"]}, {"$set": {"status": "processing"}}
            )

            try:
                if item["action"] == "add":
                    op, variables, features = endpoints.list_add_member(
                        list_id, item["twitterId"]
                    )
                else:
                    op, variables, features = endpoints.list_remove_member(
                        list_id, item["twitterId"]
                    )

                await self.client.request_with_account(owner_account, op, variables, features)

                # Success
                await self.db["list_member_queue"].update_one(
                    {"_id": item["_id"]},
                    {"$set": {"status": "done", "completedAt": datetime.utcnow()}},
                )
                self._owner_history[owner_username].append(time.time())

                if item["action"] == "add":
                    await self.list_manager.add_member_to_list(list_id, item["twitterUsername"])
                else:
                    await self.list_manager.remove_member_from_list(list_id, item["twitterUsername"])

                processed += 1
                logger.debug(f"Drip: {item['action']} @{item['twitterUsername']} → list {list_id}")

            except Exception as e:
                await self._mark_failed(item["_id"], str(e)[:200])
                logger.warning(f"Drip failed: {item['action']} @{item['twitterUsername']}: {e}")

            # Small delay between operations
            await asyncio.sleep(0.5)

        return processed

    async def _mark_failed(self, doc_id, error: str):
        await self.db["list_member_queue"].update_one(
            {"_id": doc_id},
            {"$set": {"status": "failed", "error": error, "completedAt": datetime.utcnow()}},
        )
