"""Add/remove members from Twitter Lists with balanced distribution."""
import logging
from datetime import datetime

from twitter.client import TwitterGraphQLClient
from twitter import endpoints
from monitor.list_manager import ListManager

logger = logging.getLogger("scraper.member_manager")


class MemberManager:
    """Manages adding/removing members to/from Twitter Lists."""

    def __init__(self, client: TwitterGraphQLClient, db, pool, list_manager: ListManager):
        self.client = client
        self.db = db
        self.pool = pool
        self.list_manager = list_manager
        self.drip_worker = None  # set externally to enable drip queue

    async def resolve_user_id(self, username: str) -> str | None:
        """Resolve a username to a numeric Twitter user ID using a utility account."""
        op, variables, features = endpoints.user_by_screen_name(username)
        try:
            result = await self.client.request(op, variables, features, pool_type="utility")
            user_data = result.get("data", {}).get("user", {}).get("result", {})
            return user_data.get("rest_id")
        except Exception as e:
            logger.error(f"Failed to resolve user ID for @{username}: {e}")
            return None

    async def add_monitored_account(self, username: str, source: str = "admin") -> bool:
        """Add an account to monitoring.

        1. Check if already monitored.
        2. Resolve Twitter user ID (utility account).
        3. Find list with fewest members (under 500).
        4. Add to Twitter List via GraphQL (using list owner account).
        5. Store in monitor_accounts collection.

        Args:
            username: Twitter username to monitor.
            source: 'admin' (permanent) or 'stream' (auto-remove when no subscribers).
        """
        username_lower = username.lower()

        # Check if already monitored
        existing = await self.db["monitor_accounts"].find_one({"username": username_lower})
        if existing and existing.get("isActive"):
            logger.info(f"@{username} is already being monitored")
            return True

        # Resolve user ID
        user_id = await self.resolve_user_id(username)
        if not user_id:
            logger.error(f"Could not resolve user ID for @{username}")
            return False

        # Find list with fewest members
        target_list = await self.list_manager.get_list_with_fewest_members()
        if not target_list:
            logger.error(f"No available list with room for @{username}")
            return False

        # Get the owner account for this list
        owner_account = self.pool.get_account_by_username(target_list["ownerUsername"])
        if not owner_account:
            logger.error(
                f"Owner account @{target_list['ownerUsername']} not found for list {target_list['listId']}"
            )
            return False

        # Add to Twitter List — use drip queue if available, otherwise direct
        if self.drip_worker:
            await self.drip_worker.enqueue(
                username_lower, user_id, target_list["listId"],
                action="add", requested_by="monitor",
            )
            logger.info(f"Queued @{username} for drip add to list {target_list['listId']}")
        else:
            op, variables, features = endpoints.list_add_member(target_list["listId"], user_id)
            try:
                await self.client.request_with_account(owner_account, op, variables, features)
            except Exception as e:
                logger.error(f"Failed to add @{username} to list {target_list['listId']}: {e}")
                return False
            await self.list_manager.add_member_to_list(target_list["listId"], username_lower)

        # Fetch profile metadata (utility account)
        display_name = username
        profile_image = ""
        follower_count = 0
        try:
            op2, variables2, features2 = endpoints.user_by_screen_name(username)
            result = await self.client.request(op2, variables2, features2, pool_type="utility")
            user_result = result.get("data", {}).get("user", {}).get("result", {})
            legacy = user_result.get("legacy", {})
            user_core = user_result.get("core", {})
            display_name = user_core.get("name") or legacy.get("name", username)
            profile_image = legacy.get("profile_image_url_https", "")
            follower_count = legacy.get("followers_count", 0)
        except Exception:
            pass  # Non-critical — use defaults

        # Save to monitor_accounts
        update_set = {
            "username": username_lower,
            "twitterId": user_id,
            "displayName": display_name,
            "profileImageUrl": profile_image,
            "followerCount": follower_count,
            "listId": target_list["listId"],
            "isActive": True,
        }
        set_on_insert = {
            "subscribers": [],
            "subscriberCount": 0,
            "lastTweetId": None,
            "lastCheckedAt": None,
            "createdAt": datetime.utcnow(),
        }
        # Only set source on new documents (don't overwrite admin → stream)
        if source:
            set_on_insert["source"] = source

        await self.db["monitor_accounts"].update_one(
            {"username": username_lower},
            {
                "$set": update_set,
                "$setOnInsert": set_on_insert,
            },
            upsert=True,
        )

        logger.info(
            f"Now monitoring @{username} on list {target_list['listId']} "
            f"(owner=@{target_list['ownerUsername']}, members={target_list['memberCount'] + 1})"
        )
        return True

    async def remove_monitored_account(self, username: str) -> bool:
        """Remove an account from monitoring.

        1. Look up monitor_accounts record.
        2. Remove from Twitter List via GraphQL (using list owner account).
        3. Update list tracking.
        4. Mark monitor_accounts as inactive.
        """
        username_lower = username.lower()
        doc = await self.db["monitor_accounts"].find_one({"username": username_lower})
        if not doc:
            logger.warning(f"@{username} is not in monitor_accounts")
            return False

        # Remove from Twitter List if assigned
        if doc.get("listId") and doc.get("twitterId"):
            list_doc = await self.list_manager.get_list_by_id(doc["listId"])
            if list_doc:
                owner_account = self.pool.get_account_by_username(list_doc["ownerUsername"])
                if owner_account:
                    op, variables, features = endpoints.list_remove_member(
                        doc["listId"], doc["twitterId"]
                    )
                    try:
                        await self.client.request_with_account(
                            owner_account, op, variables, features
                        )
                    except Exception as e:
                        # Expected to fail for suspended/deleted accounts — Twitter won't allow it
                        logger.debug(f"List API removal failed for @{username} (expected if suspended): {e}")

                await self.list_manager.remove_member_from_list(doc["listId"], username_lower)

        # Mark as inactive
        await self.db["monitor_accounts"].update_one(
            {"username": username_lower},
            {"$set": {"isActive": False}},
        )
        logger.info(f"Stopped monitoring @{username}")
        return True
