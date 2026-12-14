"""Detect profile changes, suspensions, and pin changes for monitored accounts."""
import asyncio
import hashlib
import json
import logging
import random
from datetime import datetime

from twitter.client import TwitterGraphQLClient
from twitter import endpoints, parser
from cache import publish_profile_change, publish_account_suspended, publish_pin_changed

logger = logging.getLogger("scraper.profile_checker")


class ProfileChecker:
    """Periodically checks monitored accounts for profile changes, suspensions, and pin changes."""

    def __init__(self, client: TwitterGraphQLClient, db, member_manager=None):
        self.client = client
        self.db = db
        self.member_manager = member_manager
        self._running = False

    async def start(self, check_interval: int = 600):
        """Start checking profiles every check_interval seconds."""
        self._running = True
        logger.info("Profile checker starting...")

        while self._running:
            try:
                await self._check_profiles()
                await asyncio.sleep(check_interval)
            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"Profile checker error: {e}")
                await asyncio.sleep(30)

    async def stop(self):
        self._running = False

    async def _verify_suspension(self, username: str) -> str | None:
        """Double-check a suspension using a different account pool.

        Returns the reason string ("Suspended", "NotFound", etc.) if confirmed,
        or None if the account is actually accessible (false positive).
        """
        try:
            op, variables, features = endpoints.user_by_screen_name(username)
            result = await self.client.request(
                op, variables, features, pool_type="ondemand"
            )
            raw_user = result.get("data", {}).get("user", {}).get("result", {})
            typename = raw_user.get("__typename", "")

            if typename == "UserUnavailable" or not raw_user:
                return raw_user.get("reason", "Suspended") if raw_user else "NotFound"

            # Account is accessible — first check was a false positive
            return None
        except Exception as e:
            logger.warning(f"Verification call failed for @{username}: {e}")
            # If verification itself fails, don't confirm — skip this account
            return None

    async def _handle_confirmed_suspension(self, username: str, reason: str):
        """Publish alert, mark as alerted, and remove from list if assigned."""
        suspension_type = "deactivated" if "deactivat" in reason.lower() else "suspended"
        logger.info(f"@{username} confirmed {suspension_type} (reason: {reason})")

        await publish_account_suspended({
            "username": username,
            "type": suspension_type,
            "reason": reason,
        })
        await self.db["monitor_accounts"].update_one(
            {"username": username},
            {"$set": {"_suspensionAlerted": True}},
        )

        # Remove from Twitter list to free up slots
        if self.member_manager:
            try:
                await self.member_manager.remove_monitored_account(username)
                logger.info(f"@{username} removed from monitoring (suspended)")
            except Exception as e:
                logger.warning(f"Failed to remove @{username} from list: {e}")

    async def _check_profiles(self):
        """Check all monitored accounts for profile changes, suspensions, and pin changes."""
        cursor = self.db["monitor_accounts"].find({"isActive": True})
        accounts = await cursor.to_list(length=1000)

        if not accounts:
            return

        # Track consecutive NotFound failures to detect broken scraper account.
        # NotFound alerts are deferred until a subsequent success proves the scraper is working.
        consecutive_not_found = 0
        MAX_CONSECUTIVE_NOT_FOUND = 5  # abort cycle if 5+ in a row
        pending_not_found = []  # [(username, acct), ...] — deferred until scraper proves healthy

        for acct in accounts:
            username = acct["username"]
            try:
                op, variables, features = endpoints.user_by_screen_name(username)
                result = await self.client.request(
                    op, variables, features, pool_type="utility"
                )

                # Check for suspension/deactivation — parse_user returns None for UserUnavailable
                raw_user = result.get("data", {}).get("user", {}).get("result", {})
                typename = raw_user.get("__typename", "")

                if typename == "UserUnavailable" or not raw_user:
                    reason = raw_user.get("reason", "Suspended") if raw_user else "NotFound"

                    if reason == "NotFound":
                        # Defer NotFound alerts — may be our scraper account that's broken
                        consecutive_not_found += 1
                        if consecutive_not_found >= MAX_CONSECUTIVE_NOT_FOUND:
                            logger.error(
                                f"Aborting profile check cycle: {consecutive_not_found} consecutive "
                                f"NotFound failures — utility account likely broken/suspended"
                            )
                            return  # Don't publish any of the deferred alerts
                        if not acct.get("_suspensionAlerted"):
                            pending_not_found.append((username, acct))
                    else:
                        # Explicit suspension reason — verify with a second account before alerting
                        consecutive_not_found = 0
                        if not acct.get("_suspensionAlerted"):
                            verified_reason = await self._verify_suspension(username)
                            if verified_reason:
                                await self._handle_confirmed_suspension(username, verified_reason)
                            else:
                                logger.info(f"@{username} suspension NOT confirmed by verification — skipping")
                    continue

                # Successful fetch — scraper is working, reset counter
                consecutive_not_found = 0

                # Flush any deferred NotFound alerts now that we know the scraper is healthy
                for nf_username, nf_acct in pending_not_found:
                    # Verify each deferred NotFound with a second account
                    verified_reason = await self._verify_suspension(nf_username)
                    if verified_reason:
                        await self._handle_confirmed_suspension(nf_username, verified_reason)
                    else:
                        logger.info(f"@{nf_username} NotFound NOT confirmed by verification — skipping")
                pending_not_found = []

                parsed = parser.parse_user_by_screen_name(result)
                if not parsed:
                    continue

                # Clear suspension flag if account is accessible again
                if acct.get("_suspensionAlerted"):
                    await self.db["monitor_accounts"].update_one(
                        {"username": username},
                        {"$set": {"_suspensionAlerted": False}},
                    )

                # ── Pin change detection ─────────────────────────
                new_pinned = parsed.get("pinnedTweetId")
                old_pinned = acct.get("lastPinnedTweetId")

                if old_pinned and new_pinned and old_pinned != new_pinned:
                    logger.info(f"@{username} pinned tweet changed: {old_pinned} → {new_pinned}")
                    await publish_pin_changed({
                        "username": username,
                        "tweetId": new_pinned,
                        "tweetUrl": f"https://x.com/{username}/status/{new_pinned}",
                        "oldTweetId": old_pinned,
                    })

                # ── Profile change detection ─────────────────────
                profile_fields = {
                    "name": parsed.get("name", ""),
                    "description": parsed.get("description", ""),
                    "profileImageUrl": parsed.get("profileImageUrl", ""),
                    "profileBannerUrl": parsed.get("profileBannerUrl", ""),
                    "location": parsed.get("location", ""),
                    "url": parsed.get("url", ""),
                }
                profile_hash = hashlib.sha256(
                    json.dumps(profile_fields, sort_keys=True).encode()
                ).hexdigest()

                old_hash = acct.get("lastProfileHash")

                if old_hash and old_hash != profile_hash:
                    changes = {}
                    for field in profile_fields:
                        old_val = acct.get(f"_prev_{field}", "")
                        new_val = profile_fields[field]
                        if old_val != new_val:
                            changes[field] = {"old": old_val, "new": new_val}

                    if changes:
                        logger.info(f"@{username} profile changed: {list(changes.keys())}")
                        await publish_profile_change({
                            "username": username,
                            "changes": changes,
                        })

                # ── Update stored data ───────────────────────────
                update_fields = {
                    "lastProfileHash": profile_hash,
                    "lastProfileCheckAt": datetime.utcnow(),
                    "displayName": parsed.get("name", ""),
                    "profileImageUrl": parsed.get("profileImageUrl", ""),
                    "followerCount": parsed.get("followers", 0),
                    "lastPinnedTweetId": new_pinned,
                }
                for field in profile_fields:
                    update_fields[f"_prev_{field}"] = profile_fields[field]

                await self.db["monitor_accounts"].update_one(
                    {"username": username},
                    {"$set": update_fields},
                )

            except Exception as e:
                logger.warning(f"Profile check failed for @{username}: {e}")

            await asyncio.sleep(random.uniform(0.5, 1.5))  # Jittered delay
