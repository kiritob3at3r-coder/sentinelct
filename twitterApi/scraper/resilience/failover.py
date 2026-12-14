"""Account suspension failover — detect, migrate lists, promote reserve accounts."""
import asyncio
import logging
import time
from datetime import datetime

from twitter.client import TwitterGraphQLClient
from twitter import endpoints

logger = logging.getLogger("scraper.resilience.failover")

BAN_WAVE_THRESHOLD = 5
BAN_WAVE_WINDOW = 3600
UTILITY_MIN_KEEP = 10  # never drop utility pool below this


class FailoverManager:
    """Handles account suspension detection and automatic failover."""

    def __init__(self, client, db, pool, list_manager, member_manager,
                 alerter=None, health_score=None):
        self.client = client
        self.db = db
        self.pool = pool
        self.list_manager = list_manager
        self.member_manager = member_manager
        self.alerter = alerter
        self.health_score = health_score
        self._running = False
        self._suspension_times = []
        self._ban_wave_mode = False

    async def start(self, interval: int = 900):
        """Run health checks at configured interval."""
        self._running = True
        logger.info("Failover manager starting (interval=%ds)", interval)

        while self._running:
            try:
                await self._check_all_accounts()
                if self.health_score:
                    score = await self.health_score.calculate()
                    if score < 50 and self.alerter:
                        warnings = await self.health_score.get_pool_warnings()
                        reason = "; ".join(warnings) if warnings else "Multiple issues"
                        await self.alerter.alert_health_score(score, reason)
                await asyncio.sleep(interval)
            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"Failover check error: {e}")
                await asyncio.sleep(60)

    async def stop(self):
        self._running = False

    async def _check_all_accounts(self):
        all_accounts = self.pool.get_all_accounts_status()
        active_accounts = [a for a in all_accounts if a["status"] == "active"]

        if not active_accounts:
            return

        logger.info(f"Health checking {len(active_accounts)} active accounts...")
        suspended_this_round = []

        for acct_info in active_accounts:
            username = acct_info["username"]
            account = self.pool.get_account_by_username(username)
            if not account:
                continue
            try:
                op, variables, features = endpoints.user_by_screen_name(username)
                await self.client.request_with_account(account, op, variables, features)
                await self.pool.mark_success(username)
            except Exception as e:
                error_str = str(e)
                if "401" in error_str or "403" in error_str:
                    logger.warning(f"Account @{username} suspended/locked: {error_str}")
                    await self.pool.mark_suspended(username)
                    await self.db["twitter_accounts"].update_one(
                        {"username": username},
                        {"$set": {"status": "suspended", "suspendedAt": datetime.utcnow()}}
                    )
                    suspended_this_round.append(username)
                    self._suspension_times.append(time.time())
            await asyncio.sleep(1)

        for username in suspended_this_round:
            await self._handle_suspension(username)
        await self._check_ban_wave()

    async def _handle_suspension(self, username):
        """Handle a suspended polling account: deactivate its list, find replacement."""
        # 1. Deactivate the suspended account's list
        list_doc = await self.db["twitter_lists"].find_one({
            "ownerUsername": username, "isActive": True,
        })

        if list_doc:
            await self.db["twitter_lists"].update_one(
                {"listId": list_doc["listId"]},
                {"$set": {"isActive": False, "deactivatedAt": datetime.utcnow()}}
            )
            logger.info(f"Deactivated list {list_doc['name']} (owner @{username} suspended)")

        members = list_doc.get("members", []) if list_doc else []
        member_count = len(members)

        # 2. Find a replacement account: reserve first, then utility
        new_account = await self._find_replacement()

        if not new_account:
            # NO replacement available — critical alert
            active_polling = len([
                a for a in self.pool.get_all_accounts_status()
                if a["status"] == "active" and a.get("pool") == "polling"
            ])
            logger.critical(
                f"CRITICAL: Polling account @{username} lost. "
                f"No reserve or utility accounts available. "
                f"Polling capacity: {active_polling}/100"
            )
            if self.alerter:
                await self.alerter.send(
                    f"🚨 <b>CRITICAL: Polling account lost</b>\n\n"
                    f"❌ @{username} suspended\n"
                    f"⚠️ NO reserve or utility accounts available to replace\n"
                    f"📉 Polling capacity reduced to <b>{active_polling}/100</b> lists\n\n"
                    f"<b>ACTION REQUIRED:</b> Add new Twitter accounts to reserve pool."
                )
            return

        new_username = new_account["username"]
        old_pool = new_account.get("pool", "reserve")

        # 3. Promote replacement to polling pool
        new_account["pool"] = "polling"
        await self.db["twitter_accounts"].update_one(
            {"username": new_username}, {"$set": {"pool": "polling"}}
        )

        # Count remaining reserves and available utility
        reserve_remaining = len([
            a for a in self.pool.get_accounts_by_pool("reserve")
            if a["status"] == "active" and a["username"] != new_username
        ])
        utility_available = len([
            a for a in self.pool.get_accounts_by_pool("utility")
            if a["status"] == "active" and a["username"] != new_username
        ])

        logger.info(
            f"Replacing @{username} with @{new_username} (from {old_pool}). "
            f"Reserve: {reserve_remaining}, Utility available: {utility_available}"
        )

        # 4. Create new list on replacement account
        list_name = f"m_{new_username}_1"
        op, variables, features = endpoints.create_list(list_name, "monitoring", True)
        try:
            result = await self.client.request_with_account(new_account, op, variables, features)
            new_list_id = result.get("data", {}).get("list", {}).get("id_str", "")
            if not new_list_id:
                logger.error(f"Failed to create replacement list on @{new_username}")
                if self.alerter:
                    await self.alerter.send(
                        f"⚠️ Promoted @{new_username} but failed to create list. "
                        f"Manual intervention needed."
                    )
                return

            await self.db["twitter_lists"].insert_one({
                "listId": new_list_id,
                "ownerUsername": new_username,
                "name": list_name,
                "memberCount": 0,
                "maxMembers": 500,
                "members": [],
                "pollIntervalSec": 8,
                "lastPolledAt": None,
                "lastTweetId": None,
                "isActive": True,
                "createdAt": datetime.utcnow(),
            })

            logger.info(f"New list {new_list_id} created on @{new_username}")

            # 5. Migrate members if the old list had any
            if members:
                asyncio.create_task(self._migrate_members(members, new_account, new_list_id))
                logger.info(f"Migration started: {member_count} members → @{new_username}")

        except Exception as e:
            logger.error(f"Failed to create replacement list: {e}")
            if self.alerter:
                await self.alerter.send(
                    f"⚠️ Promoted @{new_username} but list creation failed: {e}"
                )
            return

        # 6. Send alert
        if self.alerter:
            await self.alerter.send(
                f"🔄 <b>Replaced suspended polling account</b>\n\n"
                f"❌ @{username} → ✅ @{new_username}\n"
                f"📋 New list: {list_name}\n"
                f"👥 Members to migrate: {member_count}\n"
                f"🔹 Source: {old_pool} pool\n\n"
                f"Reserve remaining: <b>{reserve_remaining}</b> | "
                f"Utility available: <b>{utility_available}</b>"
            )

    async def _find_replacement(self):
        """Find a replacement account: reserve first, then utility (keep min 10)."""
        # Try reserve pool first
        reserve_accounts = self.pool.get_accounts_by_pool("reserve")
        reserve_active = [a for a in reserve_accounts if a["status"] == "active"]
        if reserve_active:
            return reserve_active[0]

        # Try utility pool (keep minimum UTILITY_MIN_KEEP)
        utility_accounts = self.pool.get_accounts_by_pool("utility")
        utility_active = [a for a in utility_accounts if a["status"] == "active"]
        if len(utility_active) > UTILITY_MIN_KEEP:
            return utility_active[0]

        return None

    async def _migrate_members(self, members, new_account, new_list_id):
        migrated = 0
        failed = 0
        for username in members:
            try:
                monitor_doc = await self.db["monitor_accounts"].find_one(
                    {"username": username.lower()}
                )
                if not monitor_doc or not monitor_doc.get("twitterId"):
                    failed += 1
                    continue
                user_id = monitor_doc["twitterId"]
                op, variables, features = endpoints.list_add_member(new_list_id, user_id)
                await self.client.request_with_account(new_account, op, variables, features)
                await self.list_manager.add_member_to_list(new_list_id, username)
                await self.db["monitor_accounts"].update_one(
                    {"username": username.lower()}, {"$set": {"listId": new_list_id}}
                )
                migrated += 1
                await asyncio.sleep(18)
            except Exception as e:
                logger.error(f"Failed to migrate @{username}: {e}")
                failed += 1
                await asyncio.sleep(5)

        logger.info(f"List migration complete: {migrated}/{len(members)} migrated, {failed} failed")
        if self.alerter:
            await self.alerter.send(
                f"✅ <b>List migration complete</b>\n"
                f"📋 {new_list_id}\n"
                f"👥 {migrated}/{len(members)} members migrated\n"
                f"{'❌ ' + str(failed) + ' failed' if failed else '✅ All successful'}"
            )

    async def _check_ban_wave(self):
        now = time.time()
        self._suspension_times = [t for t in self._suspension_times if now - t < BAN_WAVE_WINDOW]
        if len(self._suspension_times) >= BAN_WAVE_THRESHOLD and not self._ban_wave_mode:
            self._ban_wave_mode = True
            minutes = int((now - self._suspension_times[0]) / 60)
            logger.critical(f"BAN WAVE: {len(self._suspension_times)} suspensions in {minutes}min")
            if self.alerter:
                await self.alerter.alert_ban_wave(len(self._suspension_times), minutes)
        elif len(self._suspension_times) < BAN_WAVE_THRESHOLD and self._ban_wave_mode:
            self._ban_wave_mode = False
            logger.info("Ban wave appears over")

    @property
    def is_ban_wave(self) -> bool:
        return self._ban_wave_mode
