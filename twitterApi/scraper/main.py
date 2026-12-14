"""Entry point for the Twitter scraper service."""
import asyncio
import json
import logging
import signal
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

from config import (
    ACCOUNTS_FILE, PROXY, HEALTH_CHECK_INTERVAL, HOURLY_REPORT_INTERVAL,
)
from db import get_db, close_db
from cache import close_redis
from utils import setup_logging
from accounts.pool import AccountPool
from proxy.manager import ProxyManager
from twitter.client import TwitterGraphQLClient
from monitor.list_manager import ListManager
from monitor.list_poller import ListPoller
from monitor.member_manager import MemberManager
from workers.request_worker import RequestWorker
from workers.delete_detector import DeleteDetector
from workers.profile_checker import ProfileChecker
from workers.pool_listener import PoolListener
from twitter.query_id_updater import QueryIdUpdater

# ── Resilience + Crypto modules ────────────────────────────────────────
from alerts.telegram import TelegramAlerter
from resilience.health_score import HealthScoreManager
from resilience.failover import FailoverManager
from resilience.db_buffer import DbBuffer
from resilience.backup import BackupManager
from resilience.pool_scaler import PoolScaler
from resilience.proxy_health import ProxyHealthMonitor
from crypto.worker import CryptoProcessor
from workers.drip_worker import DripWorker

logger = logging.getLogger("scraper.main")


async def _gather_startup_stats(db, pool, proxy_manager) -> dict:
    """Gather stats for the startup Telegram message."""
    all_accounts = pool.get_all_accounts_status()
    active_lists = await db["twitter_lists"].count_documents({"isActive": True})
    total_lists = await db["twitter_lists"].count_documents({})
    monitor_count = await db["monitor_accounts"].count_documents({"isActive": True})
    tweet_count = await db["tweets"].estimated_document_count()

    return {
        "active_accounts": sum(1 for a in all_accounts if a["status"] == "active"),
        "total_accounts": len(all_accounts),
        "suspended_accounts": sum(1 for a in all_accounts if a["status"] == "suspended"),
        "active_lists": active_lists,
        "total_lists": total_lists,
        "proxy_count": len(proxy_manager.get_proxies()),
        "monitor_count": monitor_count,
        "tweet_count": tweet_count,
    }


async def _daily_reset_loop(db):
    """Reset daily counters at midnight UTC."""
    while True:
        try:
            now = datetime.now(timezone.utc)
            # Calculate seconds until next midnight UTC
            tomorrow = (now + timedelta(days=1)).replace(hour=0, minute=0, second=0, microsecond=0)
            wait = (tomorrow - now).total_seconds()
            await asyncio.sleep(wait)

            await db["twitter_accounts"].update_many({}, {"$set": {
                "requestsToday": 0, "errorsToday": 0, "count429Today": 0,
            }})
            logger.info("Daily account counters reset")
        except asyncio.CancelledError:
            break
        except Exception as e:
            logger.error(f"Daily reset error: {e}")
            await asyncio.sleep(3600)


async def _weekly_report_loop(db, pool, proxy_manager, alerter):
    """Send weekly health report every Sunday midnight UTC."""
    while True:
        try:
            now = datetime.now(timezone.utc)
            # Calculate seconds until next Sunday 00:00 UTC
            days_until_sunday = (6 - now.weekday()) % 7
            if days_until_sunday == 0:
                days_until_sunday = 7  # always wait until NEXT Sunday
            next_sunday = (now + timedelta(days=days_until_sunday)).replace(
                hour=0, minute=0, second=0, microsecond=0
            )
            wait = (next_sunday - now).total_seconds()
            if wait < 60:
                wait = 7 * 86400  # safety: never loop faster than 7 days
            await asyncio.sleep(wait)

            # Gather stats
            all_accounts = pool.get_all_accounts_status()
            active = sum(1 for a in all_accounts if a["status"] == "active")
            resting = sum(1 for a in pool._accounts.values() if a.get("restingUntil") and a["restingUntil"] > datetime.now(timezone.utc).timestamp())
            suspended = sum(1 for a in all_accounts if a["status"] == "suspended")

            week_ago = datetime.now(timezone.utc) - timedelta(days=7)
            tweets_week = await db["tweets"].count_documents({"detectedAt": {"$gt": week_ago}})
            api_requests = await db["usage_logs"].count_documents({"createdAt": {"$gt": week_ago}})

            # Proxy stats
            proxies = proxy_manager.get_proxies()
            proxy_count = len(proxies)

            # List stats
            active_lists = await db["twitter_lists"].count_documents({"isActive": True})
            monitor_count = await db["monitor_accounts"].count_documents({"isActive": True})

            # Revenue
            payments_week = await db["payments"].count_documents({"createdAt": {"$gt": week_ago}, "status": "completed"}) if "payments" in await db.list_collection_names() else 0

            msg = (
                f"📊 <b>Weekly Health Report</b>\n\n"
                f"🐦 <b>Accounts:</b>\n"
                f"├ Active: {active}/{len(all_accounts)}\n"
                f"├ Resting: {resting}\n"
                f"└ Suspended: {suspended}\n\n"
                f"🌐 <b>Proxies:</b> {proxy_count} loaded\n\n"
                f"📋 <b>Lists:</b>\n"
                f"├ Active: {active_lists}\n"
                f"└ Monitored accounts: {monitor_count}\n\n"
                f"📡 <b>Traffic (7d):</b>\n"
                f"├ Tweets collected: {tweets_week:,}\n"
                f"└ API requests served: {api_requests:,}\n\n"
                f"💰 Payments this week: {payments_week}"
            )
            await alerter.send(msg)
            logger.info("Sent weekly health report")

        except asyncio.CancelledError:
            break
        except Exception as e:
            logger.error(f"Weekly report error: {e}")
            await asyncio.sleep(3600)


async def _hourly_report_loop(db, pool, proxy_manager, health_score, alerter):
    """Send hourly health report via Telegram."""
    while True:
        try:
            await asyncio.sleep(HOURLY_REPORT_INTERVAL)

            # Tweets in last hour
            hour_ago = datetime.now(timezone.utc) - timedelta(hours=1)
            tweets_last_hour = await db["tweets"].count_documents(
                {"detectedAt": {"$gt": hour_ago}}
            )

            # Average latency
            pipeline = [
                {"$match": {"detectedAt": {"$gt": hour_ago}, "latencyMs": {"$exists": True}}},
                {"$group": {"_id": None, "avg": {"$avg": "$latencyMs"}}},
            ]
            cursor = db["tweets"].aggregate(pipeline)
            agg = await cursor.to_list(length=1)
            avg_latency = int(agg[0]["avg"]) if agg else 0

            # Errors in last hour
            error_count = sum(
                1 for a in pool.get_all_accounts_status()
                if a.get("errorCount", 0) > 0
            )

            # DB size
            db_stats = await db.command("dbStats")
            db_size_mb = round(db_stats.get("dataSize", 0) / 1024 / 1024, 1)

            active_lists = await db["twitter_lists"].count_documents({"isActive": True})
            score = await health_score.get_score()

            stats = {
                "tweets_last_hour": tweets_last_hour,
                "avg_latency_ms": avg_latency,
                "active_lists": active_lists,
                "error_count": error_count,
                "db_size_mb": db_size_mb,
                "health_score": score,
            }

            await alerter.send_hourly_report(stats)

        except asyncio.CancelledError:
            break
        except Exception as e:
            logger.error(f"Hourly report error: {e}")
            await asyncio.sleep(60)


async def _stats_sync_loop(pool):
    """Sync in-memory account stats to MongoDB every 60s."""
    while True:
        try:
            await asyncio.sleep(60)
            await pool.sync_stats_to_db()
        except asyncio.CancelledError:
            break
        except Exception as e:
            logger.error(f"Stats sync error: {e}")
            await asyncio.sleep(60)


async def main():
    setup_logging()
    logger.info("Twitter Scraper Service starting...")

    # Connect to MongoDB
    db = await get_db()

    # Load account pool
    pool = AccountPool(db=db)

    # Try loading from file first (bootstrap), then from DB
    accounts_path = ACCOUNTS_FILE
    if not Path(accounts_path).exists():
        for candidate in ["accounts/accounts.json", "../accounts.json"]:
            if Path(candidate).exists():
                accounts_path = candidate
                break

    lists_data = []
    if Path(accounts_path).exists():
        logger.info(f"Loading accounts from {accounts_path}")
        await pool.load_from_file(accounts_path)

        with open(accounts_path) as f:
            file_data = json.load(f)
            lists_data = file_data.get("lists", [])

        # Save accounts to DB (encrypted)
        await pool.save_to_db()
    else:
        logger.info("No accounts file found, loading from DB")
        await pool.load_from_db()

    if pool.get_active_count() == 0:
        logger.error("No active accounts available! Scraper cannot operate.")
        logger.error("Please provide valid account cookies in accounts.json")

    # ── Proxy Management ─────────────────────────────────────────────────
    proxy_manager = ProxyManager(db, fallback_proxy=PROXY)
    dynamic = await proxy_manager.initialize(pool)
    if dynamic:
        logger.info("Dynamic proxy management active (Webshare API)")
    else:
        logger.info("Using static fallback proxy")

    # Initialize core components
    client = TwitterGraphQLClient(pool, PROXY)
    list_manager = ListManager(client, db, pool)
    member_manager = MemberManager(client, db, pool, list_manager)
    list_poller = ListPoller(client, db, pool, list_manager)
    request_worker = RequestWorker(client, db, member_manager=member_manager)
    delete_detector = DeleteDetector(client, db)
    profile_checker = ProfileChecker(client, db, member_manager=member_manager)

    # ── Protection: drip queue for list member adds ───────────────────────
    drip_worker = DripWorker(client, db, pool, list_manager)
    member_manager.drip_worker = drip_worker
    # ── Resilience components ─────────────────────────────────────────────
    alerter = TelegramAlerter()
    health_score = HealthScoreManager(pool, proxy_manager, db)
    failover_manager = FailoverManager(
        client, db, pool, list_manager, member_manager,
        alerter=alerter, health_score=health_score,
    )
    db_buffer = DbBuffer(db, alerter=alerter)
    backup_manager = BackupManager(accounts_file=accounts_path)
    # ── Protection: pool scaler + proxy health ────────────────────────────
    pool_scaler = PoolScaler(pool, db, alerter=alerter)
    proxy_health = ProxyHealthMonitor(db, pool, alerter=alerter)
    client.proxy_health = proxy_health
    # Use a Webshare proxy if available; fall back to static PROXY
    _updater_proxy = (proxy_manager.get_proxies() or [PROXY])[0]
    query_id_updater = QueryIdUpdater(_updater_proxy, alerter=alerter, db=db)

    # ── Pool listener (hot-reload accounts via Redis pub/sub) ───────────
    pool_listener = PoolListener(pool)

    # ── Crypto processor ──────────────────────────────────────────────────
    crypto_processor = CryptoProcessor(db, alerter=alerter, proxy=_updater_proxy)

    # ── List Initialization ──────────────────────────────────────────────
    if lists_data:
        await list_manager.load_lists_from_file(lists_data)

    logger.info("Initializing lists for polling accounts...")
    await list_manager.initialize_lists()

    active_lists = await list_manager.get_active_lists()
    total_members = sum(l.get("memberCount", 0) for l in active_lists)
    logger.info(
        f"List system ready: {len(active_lists)} lists, "
        f"{total_members} total members monitored"
    )

    # ── Calculate initial health score ────────────────────────────────────
    initial_score = await health_score.calculate()
    logger.info(f"Initial health score: {initial_score}/100")

    # ── Send startup Telegram alert ───────────────────────────────────────
    startup_stats = await _gather_startup_stats(db, pool, proxy_manager)
    await alerter.send_startup(startup_stats)

    # ── Start Workers ────────────────────────────────────────────────────
    NUM_REQUEST_WORKERS = 40

    tasks = [
        asyncio.create_task(list_poller.start(), name="list_poller"),
        asyncio.create_task(list_manager.start_rebalancer(), name="list_rebalancer"),
        asyncio.create_task(proxy_manager.start_refresh_loop(pool), name="proxy_refresher"),
        asyncio.create_task(proxy_manager.start_rebalance_loop(pool), name="proxy_rebalancer"),
        asyncio.create_task(delete_detector.start(check_interval=300), name="delete_detector"),
        asyncio.create_task(profile_checker.start(check_interval=600), name="profile_checker"),
        asyncio.create_task(query_id_updater.start(), name="query_id_updater"),
        # ── Resilience workers ──
        asyncio.create_task(failover_manager.start(HEALTH_CHECK_INTERVAL), name="failover_manager"),
        asyncio.create_task(db_buffer.start_health_check(), name="db_health_check"),
        asyncio.create_task(backup_manager.start(), name="backup_manager"),
        # ── Crypto processor ──
        asyncio.create_task(crypto_processor.start(concurrency=6), name="crypto_processor"),
        # ── Pool listener ──
        asyncio.create_task(pool_listener.start(), name="pool_listener"),
        # ── Hourly report ──
        asyncio.create_task(
            _hourly_report_loop(db, pool, proxy_manager, health_score, alerter),
            name="hourly_report",
        ),
        # ── Protection workers ──
        asyncio.create_task(pool_scaler.start(), name="pool_scaler"),
        asyncio.create_task(proxy_health.start(), name="proxy_health"),
        asyncio.create_task(drip_worker.start(), name="drip_worker"),
        asyncio.create_task(_stats_sync_loop(pool), name="stats_sync"),
        asyncio.create_task(_daily_reset_loop(db), name="daily_reset"),
        asyncio.create_task(
            _weekly_report_loop(db, pool, proxy_manager, alerter),
            name="weekly_report",
        ),
    ]

    # ── Parallel request workers ──
    for i in range(NUM_REQUEST_WORKERS):
        tasks.append(
            asyncio.create_task(request_worker.start(worker_id=i), name=f"request_worker_{i}")
        )
    logger.info(f"Started {NUM_REQUEST_WORKERS} request workers")

    logger.info("All workers started")

    # Handle shutdown
    shutdown_event = asyncio.Event()

    def handle_signal(sig):
        logger.info(f"Received signal {sig}, shutting down...")
        shutdown_event.set()

    loop = asyncio.get_running_loop()
    for sig in (signal.SIGINT, signal.SIGTERM):
        loop.add_signal_handler(sig, handle_signal, sig)

    await shutdown_event.wait()

    # Stop all workers
    logger.info("Stopping workers...")
    list_poller._running = False
    list_manager._rebalance_running = False
    proxy_manager._running = False
    request_worker._running = False
    delete_detector._running = False
    profile_checker._running = False
    query_id_updater._running = False
    pool_listener._running = False
    await pool_scaler.stop()
    await proxy_health.stop()
    await drip_worker.stop()
    await failover_manager.stop()
    await backup_manager.stop()
    await crypto_processor.stop()

    for task in tasks:
        task.cancel()

    await asyncio.gather(*tasks, return_exceptions=True)
    await alerter.close()
    await client.close()
    await close_redis()
    await close_db()

    logger.info("Scraper service stopped")


if __name__ == "__main__":
    asyncio.run(main())
