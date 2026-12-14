"""Health score system — 0-100 score stored in Redis, drives worker behavior."""
import logging
from cache import get_redis
from config import REDIS_PREFIX

logger = logging.getLogger("scraper.resilience.health_score")

POOL_MINIMUMS = {"polling": 10, "ondemand": 8, "utility": 5, "reserve": 0}
POOL_ALERTS = {"polling": 12, "ondemand": 10, "utility": 7}
HEALTH_KEY = f"{REDIS_PREFIX}health_score"


class HealthScoreManager:
    """Calculates and stores system health score (0-100) in Redis."""

    def __init__(self, pool, proxy_manager, db):
        self.pool = pool
        self.proxy_manager = proxy_manager
        self.db = db

    async def calculate(self) -> int:
        score = 100
        reasons = []

        all_accounts = self.pool.get_all_accounts_status()
        active = sum(1 for a in all_accounts if a["status"] == "active")
        suspended = sum(1 for a in all_accounts if a["status"] == "suspended")
        total = len(all_accounts)

        if total > 0:
            active_pct = active / total
            if active_pct < 0.5:
                score -= 40
                reasons.append(f"Only {active}/{total} accounts active")
            elif active_pct < 0.75:
                score -= 20
                reasons.append(f"{suspended} accounts suspended")
            elif suspended > 0:
                score -= 5 * min(suspended, 5)

        for pool_type, minimum in POOL_MINIMUMS.items():
            pool_active = sum(
                1 for a in all_accounts
                if a.get("pool") == pool_type and a["status"] == "active"
            )
            if pool_active < minimum:
                score -= 15
                reasons.append(f"{pool_type} pool below minimum ({pool_active}/{minimum})")

        proxies = self.proxy_manager.get_proxies()
        if len(proxies) == 0:
            score -= 20
            reasons.append("No proxies available")
        elif len(proxies) < 3:
            score -= 10
            reasons.append(f"Only {len(proxies)} proxies")

        try:
            await self.db.command("ping")
        except Exception:
            score -= 30
            reasons.append("MongoDB unreachable")

        try:
            r = await get_redis()
            await r.ping()
        except Exception:
            score -= 15
            reasons.append("Redis unreachable")

        score = max(0, min(100, score))

        try:
            r = await get_redis()
            await r.set(HEALTH_KEY, str(score))
        except Exception:
            pass

        if reasons:
            logger.info(f"Health score: {score}/100 — {'; '.join(reasons)}")
        else:
            logger.debug(f"Health score: {score}/100 — nominal")

        return score

    async def get_score(self) -> int:
        try:
            r = await get_redis()
            val = await r.get(HEALTH_KEY)
            return int(val) if val else 100
        except Exception:
            return 100

    async def should_run_worker(self, priority: int) -> bool:
        """Check if worker should run. Priority: 1=polling, 2=health, 3=API, 4=delete, 5=profile, 6=rebalance."""
        score = await self.get_score()
        if priority <= 1:
            return True
        if priority <= 2:
            return score > 0
        if priority <= 3:
            return score >= 25
        if priority <= 4:
            return score >= 50
        if priority <= 5:
            return score >= 50
        return score >= 75

    async def get_pool_warnings(self) -> list[str]:
        warnings = []
        all_accounts = self.pool.get_all_accounts_status()
        for pool_type, alert_at in POOL_ALERTS.items():
            pool_active = sum(
                1 for a in all_accounts
                if a.get("pool") == pool_type and a["status"] == "active"
            )
            if pool_active < alert_at:
                warnings.append(f"{pool_type} pool low: {pool_active} active (alert at {alert_at})")
        return warnings
