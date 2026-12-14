"""Crypto processing worker — detect contracts, enrich, update tweets."""
import asyncio
import json
import logging
from datetime import datetime

from cache import get_redis
from config import REDIS_PREFIX, PROXY
from crypto.detector import detect_contracts, has_crypto_keywords
from crypto.enrichment import DexScreenerEnricher
from crypto.links import generate_links
from crypto.ocr import OcrProcessor

logger = logging.getLogger("scraper.crypto.worker")


class CryptoProcessor:
    """Background worker that processes tweets for crypto intelligence."""

    def __init__(self, db, alerter=None, proxy: str = None):
        self.db = db
        self.alerter = alerter
        self.enricher = DexScreenerEnricher(db)
        self.ocr = OcrProcessor(proxy=proxy or PROXY)
        self._running = False

    async def start(self, concurrency: int = 3):
        """Start processing workers."""
        self._running = True
        logger.info(f"Crypto processor starting ({concurrency} workers)...")

        tasks = [
            asyncio.create_task(self._worker_loop(i))
            for i in range(concurrency)
        ]

        try:
            await asyncio.gather(*tasks)
        except asyncio.CancelledError:
            pass

    async def stop(self):
        self._running = False
        await self.enricher.close()
        await self.ocr.close()

    async def _worker_loop(self, worker_id: int):
        while self._running:
            try:
                # Atomically claim an unprocessed tweet
                tweet = await self.db["tweets"].find_one_and_update(
                    {"crypto.hasContract": {"$exists": False}},
                    {"$set": {"crypto.hasContract": None}},  # Mark as processing
                    sort=[("detectedAt", -1)],  # Newest first
                )

                if not tweet:
                    await asyncio.sleep(2)
                    continue

                await self.process_tweet(tweet)
                await asyncio.sleep(0.5)

            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"Crypto worker {worker_id} error: {e}")
                await asyncio.sleep(2)

    async def process_tweet(self, tweet: dict):
        """Full processing pipeline for a single tweet."""
        tweet_id = tweet.get("tweetId", "")
        content = tweet.get("content", "")

        # Step 1: Text + URL contract detection
        contracts = detect_contracts(tweet)

        # Step 2: OCR if needed (has images + crypto keywords + no contracts yet)
        ocr_data = {"processed": False, "textExtracted": None, "contractsFound": 0}
        media = tweet.get("media", [])
        photos = [m for m in media if m.get("type") == "photo"]

        if photos and has_crypto_keywords(content) and not contracts:
            ocr_data["processed"] = True
            all_ocr_text = []

            for photo in photos[:3]:  # Max 3 images
                image_url = photo.get("url", "")
                if not image_url:
                    continue

                ocr_contracts, raw_text = await self.ocr.find_contracts_in_image(image_url)
                if raw_text:
                    all_ocr_text.append(raw_text)
                contracts.extend(ocr_contracts)

            ocr_data["textExtracted"] = ("\n---\n".join(all_ocr_text))[:500] if all_ocr_text else None
            ocr_data["contractsFound"] = len([c for c in contracts if c.get("source") == "ocr"])

        # Step 3: Enrich each contract with DexScreener
        enriched_contracts = []
        for contract in contracts:
            addr = contract["address"]
            chain = contract["chain"]

            try:
                dex_data = await self.enricher.enrich_contract(addr, chain)

                if dex_data:
                    contract["dexscreener"] = dex_data
                    contract["verified"] = True

                    # Resolve unknown chain from DexScreener
                    if chain == "unknown" and dex_data.get("chainId"):
                        chain_map = {
                            "ethereum": "eth", "bsc": "bsc", "base": "base",
                            "solana": "sol", "arbitrum": "arb", "polygon": "polygon",
                        }
                        resolved = chain_map.get(dex_data["chainId"], dex_data["chainId"])
                        contract["chain"] = resolved
                        chain = resolved
                else:
                    contract["dexscreener"] = None
                    contract["verified"] = False

            except Exception as e:
                logger.error(f"Enrichment failed for {addr}: {e}")
                contract["dexscreener"] = None
                contract["verified"] = False

            # Step 4: Generate links
            contract["links"] = generate_links(addr, contract["chain"])
            enriched_contracts.append(contract)

        # Step 5: Update tweet in MongoDB
        has_contract = len(enriched_contracts) > 0
        crypto_data = {
            "hasContract": has_contract,
            "contracts": enriched_contracts,
            "ocr": ocr_data,
        }

        await self.db["tweets"].update_one(
            {"tweetId": tweet_id},
            {"$set": {"crypto": crypto_data}},
        )

        # Step 6: Publish to Redis if contracts found
        if has_contract:
            try:
                r = await get_redis()
                payload = {
                    "tweetId": tweet_id,
                    "authorUsername": tweet.get("authorUsername", ""),
                    "contracts": [
                        {
                            "address": c["address"],
                            "chain": c["chain"],
                            "source": c["source"],
                            "verified": c["verified"],
                            "tokenName": (c.get("dexscreener") or {}).get("tokenName", ""),
                            "tokenSymbol": (c.get("dexscreener") or {}).get("tokenSymbol", ""),
                        }
                        for c in enriched_contracts
                    ],
                }
                await r.publish(
                    f"{REDIS_PREFIX}contract_detected",
                    json.dumps(payload, default=str),
                )
            except Exception as e:
                logger.error(f"Failed to publish contract detection: {e}")

            # Step 7: Send Telegram alert if alerter available
            if self.alerter:
                try:
                    await self.alerter.send_contract_alert(tweet, enriched_contracts)
                except Exception as e:
                    logger.error(f"Failed to send contract alert: {e}")

            logger.info(
                f"Tweet {tweet_id}: {len(enriched_contracts)} contract(s) detected "
                f"({', '.join(c['chain'] for c in enriched_contracts)})"
            )
        else:
            logger.debug(f"Tweet {tweet_id}: no contracts")
