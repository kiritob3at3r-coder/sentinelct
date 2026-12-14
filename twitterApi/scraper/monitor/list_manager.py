"""Create and manage Twitter Lists — one private list per polling account."""
import asyncio
import logging
from datetime import datetime, timedelta

from twitter.client import TwitterGraphQLClient
from twitter import endpoints

logger = logging.getLogger("scraper.list_manager")

REBALANCE_INTERVAL = 1800  # 30 minutes
MAX_MEMBERS_PER_LIST = 500
REBALANCE_HIGH_THRESHOLD = 450
REBALANCE_LOW_THRESHOLD = 300


class ListManager:
    """Manages Twitter Lists — each polling account owns exactly one private list."""

    def __init__(self, client: TwitterGraphQLClient, db, pool):
        self.client = client
        self.db = db
        self.pool = pool
        self._rebalance_running = False

    # ── Startup ──────────────────────────────────────────────────────────

    async def initialize_lists(self):
        """On startup: ensure every polling account owns exactly one list.

        1. Load existing lists from MongoDB.
        2. For each polling account without a list, attempt CreateList via GraphQL.
        3. If CreateList fails (queryId unknown), log clearly for manual creation.
        """
        polling_accounts = self.pool.get_accounts_by_pool("polling")
        if not polling_accounts:
            logger.error("No polling accounts found — cannot create lists")
            return

        collection = self.db["twitter_lists"]
        existing = await collection.find({"isActive": True}).to_list(length=100)
        owners_with_lists = {doc["ownerUsername"] for doc in existing}

        logger.info(
            f"List init: {len(polling_accounts)} polling accounts, "
            f"{len(existing)} existing lists"
        )

        for acct in polling_accounts:
            username = acct["username"]
            if username in owners_with_lists:
                logger.info(f"  @{username} already owns a list")
                continue

            # Attempt to create a list for this account
            list_name = f"m_{username}_1"
            success = await self._create_list_for_account(acct, list_name)
            if success:
                logger.info(f"  @{username} → created list '{list_name}'")
            else:
                logger.error(
                    f"  @{username} → FAILED to create list. "
                    "Please create manually via Twitter and add to MongoDB "
                    "twitter_lists collection with ownerUsername set."
                )

            # Small delay between list creations
            await asyncio.sleep(2)

    async def _create_list_for_account(self, account: dict, name: str) -> bool:
        """Create a private Twitter List using a specific account."""
        op, variables, features = endpoints.create_list(name, "monitoring", True)
        try:
            result = await self.client.request_with_account(
                account, op, variables, features
            )
            list_data = result.get("data", {}).get("list", {})
            list_id = list_data.get("id_str", "")

            if not list_id:
                logger.error(f"CreateList returned no list ID for @{account['username']}: {result}")
                return False

            doc = {
                "listId": list_id,
                "ownerUsername": account["username"],
                "name": name,
                "memberCount": 0,
                "maxMembers": MAX_MEMBERS_PER_LIST,
                "members": [],
                "pollIntervalSec": 8,
                "lastPolledAt": None,
                "lastTweetId": None,
                "isActive": True,
                "createdAt": datetime.utcnow(),
            }
            await self.db["twitter_lists"].insert_one(doc)
            return True

        except Exception as e:
            logger.error(f"CreateList GraphQL failed for @{account['username']}: {e}")
            return False

    # ── Queries ───────────────────────────────────────────────────────────

    async def get_active_lists(self) -> list[dict]:
        """Get all active lists from MongoDB."""
        return await self.db["twitter_lists"].find(
            {"isActive": True}
        ).to_list(length=100)

    async def get_list_with_fewest_members(self) -> dict | None:
        """Find the active list with the fewest members that is under the cap.

        Prefers lists that already have members (memberCount > 0).
        Only falls back to empty lists when ALL non-empty lists are at 500 (full).
        """
        # First: try non-empty lists under the cap
        result = await self.db["twitter_lists"].find_one(
            {
                "isActive": True,
                "memberCount": {"$gt": 0, "$lt": MAX_MEMBERS_PER_LIST},
            },
            sort=[("memberCount", 1)],
        )
        if result:
            return result

        # All non-empty lists are full — fall back to an empty list
        return await self.db["twitter_lists"].find_one(
            {
                "isActive": True,
                "memberCount": 0,
            },
            sort=[("createdAt", 1)],
        )

    async def get_list_by_id(self, list_id: str) -> dict | None:
        """Get a single list by its Twitter list ID."""
        return await self.db["twitter_lists"].find_one({"listId": list_id, "isActive": True})

    # ── Updates ───────────────────────────────────────────────────────────

    async def update_last_polled(self, list_id: str, last_tweet_id: str = None):
        """Update polling state for a list."""
        update = {"$set": {"lastPolledAt": datetime.utcnow()}}
        if last_tweet_id:
            update["$set"]["lastTweetId"] = last_tweet_id
        await self.db["twitter_lists"].update_one({"listId": list_id}, update)

    async def add_member_to_list(self, list_id: str, username: str):
        """Track a member addition in MongoDB."""
        await self.db["twitter_lists"].update_one(
            {"listId": list_id},
            {
                "$addToSet": {"members": username},
                "$inc": {"memberCount": 1},
            },
        )

    async def remove_member_from_list(self, list_id: str, username: str):
        """Track a member removal in MongoDB."""
        await self.db["twitter_lists"].update_one(
            {"listId": list_id},
            {
                "$pull": {"members": username},
                "$inc": {"memberCount": -1},
            },
        )

    # ── Rebalancing ──────────────────────────────────────────────────────

    async def start_rebalancer(self):
        """Run periodic rebalancing every 30 minutes."""
        self._rebalance_running = True
        logger.info("List rebalancer started (interval=%ds)", REBALANCE_INTERVAL)

        while self._rebalance_running:
            try:
                await asyncio.sleep(REBALANCE_INTERVAL)
                await self.rebalance()
            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"Rebalance error: {e}")
                await asyncio.sleep(60)

    async def rebalance(self):
        """Move members from overloaded lists to underloaded lists.

        If any list has >450 members and another has <300,
        move members from the heavy list to the light list via
        ListRemoveMember + ListAddMember GraphQL calls.
        """
        lists = await self.get_active_lists()
        if len(lists) < 2:
            return

        heavy = [l for l in lists if l.get("memberCount", 0) > REBALANCE_HIGH_THRESHOLD]
        light = [l for l in lists if l.get("memberCount", 0) < REBALANCE_LOW_THRESHOLD]

        if not heavy or not light:
            return

        # Sort: heaviest first, lightest first
        heavy.sort(key=lambda l: l["memberCount"], reverse=True)
        light.sort(key=lambda l: l["memberCount"])

        moved = 0
        for h_list in heavy:
            for l_list in light:
                if l_list["memberCount"] >= REBALANCE_LOW_THRESHOLD:
                    continue
                if h_list["memberCount"] <= REBALANCE_HIGH_THRESHOLD:
                    break

                # Calculate how many to move
                can_give = h_list["memberCount"] - REBALANCE_HIGH_THRESHOLD
                can_take = REBALANCE_LOW_THRESHOLD - l_list["memberCount"]
                to_move = min(can_give, can_take, 10)  # max 10 per cycle per pair

                members_to_move = h_list.get("members", [])[-to_move:]
                for username in members_to_move:
                    success = await self._move_member(
                        username, h_list, l_list
                    )
                    if success:
                        moved += 1
                    await asyncio.sleep(1)  # Don't hammer the API

        if moved:
            logger.info(f"Rebalanced: moved {moved} members across lists")

    async def _move_member(self, username: str, from_list: dict, to_list: dict) -> bool:
        """Move a member from one list to another via GraphQL mutations."""
        # Resolve user ID from monitor_accounts
        monitor_doc = await self.db["monitor_accounts"].find_one(
            {"username": username.lower()}
        )
        if not monitor_doc or not monitor_doc.get("twitterId"):
            logger.warning(f"Cannot move @{username}: no twitterId found")
            return False

        user_id = monitor_doc["twitterId"]

        # Get owner accounts for both lists
        from_owner = self.pool.get_account_by_username(from_list["ownerUsername"])
        to_owner = self.pool.get_account_by_username(to_list["ownerUsername"])

        if not from_owner or not to_owner:
            logger.warning(f"Cannot move @{username}: owner account not found")
            return False

        try:
            # Remove from source list (using source list's owner account)
            op, variables, features = endpoints.list_remove_member(
                from_list["listId"], user_id
            )
            await self.client.request_with_account(from_owner, op, variables, features)
            await self.remove_member_from_list(from_list["listId"], username)

            # Add to destination list (using destination list's owner account)
            op, variables, features = endpoints.list_add_member(
                to_list["listId"], user_id
            )
            await self.client.request_with_account(to_owner, op, variables, features)
            await self.add_member_to_list(to_list["listId"], username)

            # Update monitor_accounts record
            await self.db["monitor_accounts"].update_one(
                {"username": username.lower()},
                {"$set": {"listId": to_list["listId"]}},
            )

            logger.info(
                f"Moved @{username}: list {from_list['listId']} → {to_list['listId']}"
            )
            return True

        except Exception as e:
            logger.error(f"Failed to move @{username}: {e}")
            return False

    # ── File import (legacy) ─────────────────────────────────────────────

    async def load_lists_from_file(self, lists_data: list[dict]):
        """Import existing lists from the accounts file into MongoDB."""
        collection = self.db["twitter_lists"]
        for lst in lists_data:
            await collection.update_one(
                {"listId": lst["id"]},
                {
                    "$set": {
                        "listId": lst["id"],
                        "ownerUsername": lst["owner"],
                        "name": lst["name"],
                        "isActive": True,
                    },
                    "$setOnInsert": {
                        "memberCount": 0,
                        "maxMembers": MAX_MEMBERS_PER_LIST,
                        "members": [],
                        "pollIntervalSec": 8,
                        "lastPolledAt": None,
                        "lastTweetId": None,
                        "createdAt": datetime.utcnow(),
                    },
                },
                upsert=True,
            )
        logger.info(f"Loaded {len(lists_data)} lists from file into DB")
