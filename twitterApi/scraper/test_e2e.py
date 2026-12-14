#!/usr/bin/env python3
"""End-to-end test: add a monitored account, poll lists, check for tweets."""
import asyncio
import json
import logging
import sys

logging.basicConfig(level=logging.INFO, format="[%(asctime)s] %(levelname)s %(name)s: %(message)s", datefmt="%H:%M:%S")

from config import PROXY
from db import get_db, close_db
from cache import get_redis, close_redis
from accounts.pool import AccountPool
from proxy.manager import ProxyManager
from twitter.client import TwitterGraphQLClient
from twitter import endpoints
from twitter.parser import parse_list_timeline
from monitor.list_manager import ListManager
from monitor.member_manager import MemberManager

logger = logging.getLogger("test_e2e")

# Accounts to add to monitoring for the test
TEST_ACCOUNTS = ["elonmusk", "pumpdotfun", "naval"]


async def main():
    db = await get_db()
    pool = AccountPool(db=db)
    await pool.load_from_file("/home/arisedev/twitterApi/scraper/accounts/accounts.json")

    # Proxy setup
    proxy_mgr = ProxyManager(db, fallback_proxy=PROXY)
    await proxy_mgr.initialize(pool)

    client = TwitterGraphQLClient(pool, PROXY)
    list_mgr = ListManager(client, db, pool)
    member_mgr = MemberManager(client, db, pool, list_mgr)

    # ── Step 1: Test UserByScreenName (account validation) ──
    logger.info("=== Step 1: Test UserByScreenName ===")
    op, variables, features = endpoints.user_by_screen_name("elonmusk")
    try:
        result = await client.request(op, variables, features, pool_type="utility")
        user = result.get("data", {}).get("user", {}).get("result", {})
        screen_name = user.get("legacy", {}).get("screen_name", "")
        rest_id = user.get("rest_id", "")
        logger.info(f"  UserByScreenName OK: @{screen_name} (id={rest_id})")
    except Exception as e:
        logger.error(f"  UserByScreenName FAILED: {e}")
        await client.close()
        await close_db()
        return

    # ── Step 2: Add accounts to monitoring ──
    logger.info("=== Step 2: Add accounts to monitoring ===")
    for username in TEST_ACCOUNTS:
        success = await member_mgr.add_monitored_account(username)
        if success:
            logger.info(f"  Added @{username} to monitoring")
        else:
            logger.error(f"  FAILED to add @{username}")

    # Check list member counts
    lists = await list_mgr.get_active_lists()
    for lst in lists:
        if lst.get("memberCount", 0) > 0:
            logger.info(f"  List {lst['name']}: {lst['memberCount']} members")

    # ── Step 3: Poll a list that has members ──
    logger.info("=== Step 3: Poll list for tweets ===")
    lists_with_members = [l for l in lists if l.get("memberCount", 0) > 0]
    if not lists_with_members:
        logger.error("  No lists with members found!")
    else:
        for lst in lists_with_members:
            owner = pool.get_account_by_username(lst["ownerUsername"])
            if not owner:
                logger.error(f"  Owner @{lst['ownerUsername']} not found")
                continue

            op, variables, features = endpoints.list_latest_tweets(lst["listId"], count=5)
            try:
                result = await client.request_with_account(owner, op, variables, features)
                tweets, cursor = parse_list_timeline(result)
                logger.info(f"  List {lst['name']}: got {len(tweets)} tweets")
                for t in tweets[:3]:
                    logger.info(f"    @{t.get('authorUsername','?')}: {t.get('content','')[:80]}")
            except Exception as e:
                logger.error(f"  Polling list {lst['name']} FAILED: {e}")

    # ── Step 4: Check MongoDB for stored data ──
    logger.info("=== Step 4: Check MongoDB state ===")
    monitor_count = await db["monitor_accounts"].count_documents({"isActive": True})
    list_count = await db["twitter_lists"].count_documents({"isActive": True})
    tweet_count = await db["tweets"].count_documents({})
    logger.info(f"  Monitor accounts: {monitor_count}")
    logger.info(f"  Active lists: {list_count}")
    logger.info(f"  Tweets stored: {tweet_count}")

    # ── Step 5: Test Redis pub/sub ──
    logger.info("=== Step 5: Test Redis ===")
    r = await get_redis()
    await r.set("twapi:test", "hello")
    val = await r.get("twapi:test")
    logger.info(f"  Redis set/get: {val}")
    await r.delete("twapi:test")

    logger.info("=== E2E test complete ===")

    await client.close()
    await close_redis()
    await close_db()


if __name__ == "__main__":
    asyncio.run(main())
