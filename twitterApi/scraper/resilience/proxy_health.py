"""Proxy health monitoring — track response times, detect dead/slow proxies."""
import asyncio
import logging
import time
from collections import defaultdict

logger = logging.getLogger("scraper.proxy_health")


class ProxyHealthMonitor:
    """Track proxy performance in memory, flush to MongoDB periodically."""

    SLOW_THRESHOLD_MS = 3000
    DEAD_CONSECUTIVE_ERRORS = 5
    FLUSH_INTERVAL = 60  # seconds

    def __init__(self, db, pool, alerter=None):
        self.db = db
        self.pool = pool
        self.alerter = alerter
        self._running = False
        # In-memory stats: {proxy_url: {requests, errors, total_ms, consecutive_errors, last_times}}
        self._stats = defaultdict(lambda: {
            "requests": 0,
            "errors": 0,
            "total_ms": 0,
            "consecutive_errors": 0,
            "last_times": [],  # last 20 response times
            "status": "active",
        })
        self._lock = asyncio.Lock()

    def record_request(self, proxy_url: str, response_time_ms: float, success: bool):
        """Record a proxy request result (called from client.py, non-async for speed)."""
        stats = self._stats[proxy_url]
        stats["requests"] += 1
        stats["total_ms"] += response_time_ms

        # Track last 20 response times for rolling average
        stats["last_times"].append(response_time_ms)
        if len(stats["last_times"]) > 20:
            stats["last_times"] = stats["last_times"][-20:]

        if success:
            stats["consecutive_errors"] = 0
            if stats["status"] in ("dead", "slow"):
                stats["status"] = "active"
                logger.info(f"Proxy {self._mask_proxy(proxy_url)} recovered → active")
        else:
            stats["errors"] += 1
            stats["consecutive_errors"] += 1

    async def start(self):
        """Run periodic flush to MongoDB and health checks."""
        self._running = True
        logger.info("Proxy health monitor started")

        while self._running:
            try:
                await asyncio.sleep(self.FLUSH_INTERVAL)
                if not self._running:
                    break
                await self._check_health()
                await self._flush_to_db()
            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"Proxy health error: {e}")

    async def stop(self):
        self._running = False

    async def _check_health(self):
        """Check all tracked proxies for slow/dead status."""
        for proxy_url, stats in list(self._stats.items()):
            old_status = stats["status"]

            # Check dead
            if stats["consecutive_errors"] >= self.DEAD_CONSECUTIVE_ERRORS:
                if old_status != "dead":
                    stats["status"] = "dead"
                    logger.warning(f"Proxy {self._mask_proxy(proxy_url)} marked DEAD ({stats['consecutive_errors']} consecutive errors)")
                    await self._handle_dead_proxy(proxy_url)
                continue

            # Check slow (rolling avg of last 20 requests)
            if stats["last_times"]:
                avg_ms = sum(stats["last_times"]) / len(stats["last_times"])
                if avg_ms > self.SLOW_THRESHOLD_MS:
                    if old_status != "slow":
                        stats["status"] = "slow"
                        logger.warning(f"Proxy {self._mask_proxy(proxy_url)} marked SLOW (avg {int(avg_ms)}ms)")

    async def _handle_dead_proxy(self, dead_proxy: str):
        """Reassign accounts from dead proxy to other active proxies."""
        # Find accounts using this proxy
        affected = [
            a for a in self.pool._accounts.values()
            if a.get("proxy") == dead_proxy
        ]
        if not affected:
            return

        # Find healthy proxies
        healthy = [
            url for url, s in self._stats.items()
            if s["status"] == "active" and url != dead_proxy
        ]
        if not healthy:
            logger.error(f"No healthy proxies to reassign {len(affected)} accounts from dead proxy")
            return

        for i, acct in enumerate(affected):
            new_proxy = healthy[i % len(healthy)]
            acct["proxy"] = new_proxy
            if self.db is not None:
                await self.db["twitter_accounts"].update_one(
                    {"username": acct["username"]},
                    {"$set": {"proxy": new_proxy}},
                )

        logger.info(f"Reassigned {len(affected)} accounts from dead proxy to {len(healthy)} healthy proxies")
        if self.alerter:
            await self.alerter.send(
                f"⚠️ Proxy {self._mask_proxy(dead_proxy)} dead. "
                f"{len(affected)} accounts reassigned."
            )

    async def _flush_to_db(self):
        """Write proxy stats to MongoDB."""
        if self.db is None:
            return

        collection = self.db["proxy_health"]
        for proxy_url, stats in self._stats.items():
            avg_ms = 0
            if stats["last_times"]:
                avg_ms = int(sum(stats["last_times"]) / len(stats["last_times"]))

            await collection.update_one(
                {"proxyUrl": proxy_url},
                {
                    "$set": {
                        "status": stats["status"],
                        "avgResponseMs": avg_ms,
                        "consecutiveErrors": stats["consecutive_errors"],
                        "lastCheckedAt": time.time(),
                    },
                    "$inc": {
                        "requestsToday": stats["requests"],
                        "errorsToday": stats["errors"],
                    },
                },
                upsert=True,
            )
            # Reset per-flush counters
            stats["requests"] = 0
            stats["errors"] = 0

    @staticmethod
    def _mask_proxy(url: str) -> str:
        """Mask proxy URL for logging (hide credentials)."""
        if "@" in url:
            return url.split("@")[1]
        return url
