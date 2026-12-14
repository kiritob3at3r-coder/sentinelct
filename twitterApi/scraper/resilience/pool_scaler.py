"""Dynamic pool scaling — borrow accounts from utility/reserve when ondemand is overloaded."""
import asyncio
import logging
import time

logger = logging.getLogger("scraper.pool_scaler")


class PoolScaler:
    """Scales the ondemand pool by borrowing from utility/reserve when needed."""

    ONDEMAND_MIN = 60       # original allocation
    ONDEMAND_MAX = 130      # 60 + 40 utility + 30 reserve
    UTILITY_MIN = 10        # always keep 10 for background tasks
    RESERVE_MIN = 14        # always keep 14 for suspension failover
    CHECK_INTERVAL = 30     # seconds between checks

    def __init__(self, pool, db, alerter=None):
        self.pool = pool
        self.db = db
        self.alerter = alerter
        self._running = False

    async def start(self):
        """Run scaling checks every CHECK_INTERVAL seconds."""
        self._running = True
        logger.info("Pool scaler started")

        while self._running:
            try:
                await asyncio.sleep(self.CHECK_INTERVAL)
                if not self._running:
                    break
                await self.check_and_scale()
            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"Pool scaler error: {e}")
                await asyncio.sleep(60)

    async def stop(self):
        self._running = False

    async def check_and_scale(self):
        """Check queue depth and scale ondemand pool up or down."""
        pending = await self.db["scrape_requests"].count_documents({"status": "pending"})

        now = time.time()
        all_accounts = self.pool.get_all_accounts_status()

        # Count available ondemand (active + not resting)
        ondemand_accounts = [
            a for a in self.pool._accounts.values()
            if a["pool"] == "ondemand" and a["status"] == "active"
            and (not a.get("restingUntil") or a["restingUntil"] <= now)
        ]
        available_ondemand = len(ondemand_accounts)
        current_ondemand_total = sum(1 for a in self.pool._accounts.values() if a["pool"] == "ondemand")

        # SCALE UP: queue backing up and not enough ondemand accounts
        if pending > 10 and available_ondemand < 40:
            await self._scale_up(pending, current_ondemand_total)

        # SCALE DOWN: queue empty and we have borrowed accounts
        elif pending == 0 and current_ondemand_total > self.ONDEMAND_MIN:
            await self._scale_down(current_ondemand_total)

    async def _scale_up(self, pending: int, current_ondemand: int):
        """Borrow accounts from utility, then reserve if needed."""
        # Try utility first
        utility_accounts = [
            a for a in self.pool._accounts.values()
            if a["pool"] == "utility" and a["status"] == "active"
        ]
        utility_available = len(utility_accounts) - self.UTILITY_MIN

        if utility_available > 0:
            to_borrow = min(utility_available, 10)
            borrowed = 0
            for acct in utility_accounts[:to_borrow]:
                await self._promote(acct, "utility")
                borrowed += 1
            if borrowed:
                logger.info(f"Scaled up: borrowed {borrowed} utility → ondemand (queue: {pending})")
                if self.alerter:
                    await self.alerter.send(f"⬆️ Pool scaled: +{borrowed} ondemand (from utility), queue={pending}")
            return

        # If still not enough and queue is deep, borrow from reserve
        if pending > 20:
            reserve_accounts = [
                a for a in self.pool._accounts.values()
                if a["pool"] == "reserve" and a["status"] == "active"
            ]
            reserve_available = len(reserve_accounts) - self.RESERVE_MIN

            if reserve_available > 0:
                to_borrow = min(reserve_available, 10)
                borrowed = 0
                for acct in reserve_accounts[:to_borrow]:
                    await self._promote(acct, "reserve")
                    borrowed += 1
                if borrowed:
                    logger.info(f"Scaled up: borrowed {borrowed} reserve → ondemand (queue: {pending})")
                    if self.alerter:
                        await self.alerter.send(f"⬆️ Pool scaled: +{borrowed} ondemand (from reserve), queue={pending}")

    async def _scale_down(self, current_ondemand: int):
        """Return borrowed accounts to their original pools."""
        excess = current_ondemand - self.ONDEMAND_MIN
        to_return = min(excess, 10)
        returned = 0

        for acct in list(self.pool._accounts.values()):
            if returned >= to_return:
                break
            if acct["pool"] == "ondemand" and acct.get("originalPool"):
                await self._demote(acct)
                returned += 1

        if returned:
            logger.info(f"Scaled down: returned {returned} accounts to original pools")

    async def _promote(self, acct: dict, from_pool: str):
        """Move account from its current pool to ondemand."""
        acct["originalPool"] = from_pool
        acct["pool"] = "ondemand"
        if self.db:
            await self.db["twitter_accounts"].update_one(
                {"username": acct["username"]},
                {"$set": {"pool": "ondemand", "originalPool": from_pool}},
            )

    async def _demote(self, acct: dict):
        """Return account to its original pool."""
        original = acct.pop("originalPool", "reserve")
        acct["pool"] = original
        if self.db:
            await self.db["twitter_accounts"].update_one(
                {"username": acct["username"]},
                {"$set": {"pool": original}, "$unset": {"originalPool": ""}},
            )
