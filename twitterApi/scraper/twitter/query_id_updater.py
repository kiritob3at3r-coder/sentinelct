"""Auto-detect Twitter queryId changes by scraping the frontend bundle."""
import asyncio
import logging
import re

import httpx

from config import PROXY, QUERY_ID_UPDATE_INTERVAL
from twitter.query_ids import QUERY_IDS

logger = logging.getLogger("scraper.query_id_updater")


class QueryIdUpdater:
    """Periodically fetches Twitter's main JS bundle to detect queryId changes."""

    def __init__(self, proxy: str = None, alerter=None, db=None):
        self.proxy = proxy or PROXY
        self.alerter = alerter
        self.db = db
        self._running = False

    async def start(self):
        """Start periodic queryId checking."""
        self._running = True
        logger.info("QueryId updater starting...")

        # Load IDs from MongoDB first — this is the runtime truth.
        # The static file is only a bootstrap fallback.
        await self._load_from_db()

        while self._running:
            try:
                await self._check_for_updates()
                await asyncio.sleep(QUERY_ID_UPDATE_INTERVAL)
            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"QueryId updater error: {e}")
                await asyncio.sleep(300)

    async def stop(self):
        self._running = False

    async def _load_from_db(self):
        """Load queryIds from MongoDB into the in-memory registry."""
        if self.db is None:
            return
        try:
            cursor = self.db["query_ids"].find({})
            count = 0
            async for doc in cursor:
                op_name = doc.get("operationName")
                query_id = doc.get("queryId")
                if op_name and query_id:
                    QUERY_IDS[op_name] = query_id
                    count += 1
            if count:
                logger.info(f"Loaded {count} queryIds from MongoDB")
        except Exception as e:
            logger.error(f"Failed to load queryIds from MongoDB: {e}")

    async def _check_for_updates(self):
        """Fetch Twitter's frontend and look for queryId changes."""
        try:
            async with httpx.AsyncClient(proxy=self.proxy, timeout=30) as client:
                # Step 1: Fetch x.com to find the main JS bundle URL
                resp = await client.get(
                    "https://x.com",
                    headers={
                        "user-agent": (
                            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                            "AppleWebKit/537.36 (KHTML, like Gecko) "
                            "Chrome/120.0.0.0 Safari/537.36"
                        ),
                    },
                )

                # Find main JS bundle URLs
                js_urls = re.findall(
                    r'src="(https://abs\.twimg\.com/responsive-web/client-web[^"]*\.js)"',
                    resp.text,
                )

                if not js_urls:
                    # Try alternative patterns
                    js_urls = re.findall(
                        r'"(https://abs\.twimg\.com/responsive-web/[^"]*main\.[^"]*\.js)"',
                        resp.text,
                    )

                if not js_urls:
                    logger.warning("Could not find JS bundle URLs in x.com HTML")
                    return

                # Step 2: Download bundles and search for queryIds
                changes = {}
                for js_url in js_urls[:10]:  # Check up to 10 bundles
                    try:
                        js_resp = await client.get(js_url)
                        if js_resp.status_code != 200:
                            continue

                        bundle_text = js_resp.text

                        # Search for queryId patterns
                        # Pattern: {queryId:"ABC123",operationName:"UserByScreenName",...}
                        matches = re.findall(
                            r'queryId:\s*"([^"]+)",\s*operationName:\s*"([^"]+)"',
                            bundle_text,
                        )

                        for query_id, op_name in matches:
                            if op_name in QUERY_IDS:
                                current_id = QUERY_IDS[op_name]
                                if current_id != query_id and current_id != "PLACEHOLDER":
                                    changes[op_name] = {
                                        "old": current_id,
                                        "new": query_id,
                                    }
                                # Always update in-memory to latest from Twitter
                                QUERY_IDS[op_name] = query_id
                                # Always persist to MongoDB so restarts have the truth
                                if self.db is not None:
                                    await self.db["query_ids"].update_one(
                                        {"operationName": op_name},
                                        {"$set": {"queryId": query_id}},
                                        upsert=True,
                                    )

                    except Exception as e:
                        logger.warning(f"Failed to fetch bundle {js_url}: {e}")

                if changes:
                    logger.warning(f"QueryId changes detected: {changes}")
                    # Update previousId for changed entries
                    if self.db is not None:
                        for op_name, ids in changes.items():
                            await self.db["query_ids"].update_one(
                                {"operationName": op_name},
                                {"$set": {"previousId": ids["old"]}},
                            )
                    # Send Telegram alert
                    if self.alerter:
                        await self.alerter.alert_query_ids_updated(changes)
                else:
                    logger.info("QueryIds are up to date")

        except Exception as e:
            logger.error(f"QueryId update check failed: {e}")

    async def force_update(self) -> dict:
        """Force an immediate queryId check. Returns dict of changes."""
        await self._check_for_updates()
        return {}
