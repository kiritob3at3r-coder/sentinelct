"""DexScreener API enrichment — look up token data for detected contracts."""
import asyncio
import logging
from datetime import datetime

import httpx

logger = logging.getLogger("scraper.crypto.enrichment")

DEXSCREENER_API = "https://api.dexscreener.com/latest/dex/tokens"
CACHE_TTL_SECONDS = 3600  # 1 hour


class DexScreenerEnricher:
    """Enrich contract addresses with DexScreener token data."""

    def __init__(self, db, client: httpx.AsyncClient = None):
        self.db = db
        self._client = client
        self._owns_client = client is None
        self._semaphore = asyncio.Semaphore(5)

    async def _get_client(self) -> httpx.AsyncClient:
        if self._client is None:
            self._client = httpx.AsyncClient(timeout=15)
        return self._client

    async def close(self):
        if self._owns_client and self._client:
            await self._client.aclose()
            self._client = None

    async def enrich_contract(self, address: str, chain: str = "unknown") -> dict | None:
        """Look up contract on DexScreener. Returns enrichment dict or None."""
        # Check cache first
        cached = await self._get_cached(address)
        if cached is not None:
            return cached if cached else None  # empty dict = negative cache

        async with self._semaphore:
            try:
                client = await self._get_client()
                url = f"{DEXSCREENER_API}/{address}"
                resp = await client.get(url)

                if resp.status_code == 429:
                    logger.warning("DexScreener rate limited, backing off 5s")
                    await asyncio.sleep(5)
                    return None

                if resp.status_code != 200:
                    logger.debug(f"DexScreener {resp.status_code} for {address}")
                    return None

                data = resp.json()
                pairs = data.get("pairs") or []

                if not pairs:
                    # Negative cache — token not found
                    await self._set_cached(address, {})
                    return None

                # Filter by chain if known
                if chain and chain != "unknown":
                    chain_map = {
                        "eth": "ethereum", "bsc": "bsc", "base": "base",
                        "sol": "solana", "arb": "arbitrum", "polygon": "polygon",
                        "ethereum": "ethereum", "solana": "solana",
                        "arbitrum": "arbitrum",
                    }
                    target = chain_map.get(chain, chain)
                    filtered = [p for p in pairs if p.get("chainId", "").lower() == target]
                    if filtered:
                        pairs = filtered

                # Pick the pair with highest liquidity
                best = max(pairs, key=lambda p: float(p.get("liquidity", {}).get("usd", 0) or 0))

                enrichment = {
                    "tokenName": best.get("baseToken", {}).get("name", ""),
                    "tokenSymbol": best.get("baseToken", {}).get("symbol", ""),
                    "chainId": best.get("chainId", ""),
                    "priceUsd": best.get("priceUsd", ""),
                    "liquidityUsd": float(best.get("liquidity", {}).get("usd", 0) or 0),
                    "volumeH24": float(best.get("volume", {}).get("h24", 0) or 0),
                    "marketCap": float(best.get("marketCap", 0) or 0),
                    "fdv": float(best.get("fdv", 0) or 0),
                    "pairAddress": best.get("pairAddress", ""),
                    "dexName": best.get("dexId", ""),
                    "pairCreatedAt": best.get("pairCreatedAt"),
                    "priceChange5m": float(best.get("priceChange", {}).get("m5", 0) or 0),
                    "priceChange1h": float(best.get("priceChange", {}).get("h1", 0) or 0),
                    "priceChange24h": float(best.get("priceChange", {}).get("h24", 0) or 0),
                    "lastChecked": datetime.utcnow(),
                }

                await self._set_cached(address, enrichment)
                return enrichment

            except httpx.TimeoutException:
                logger.warning(f"DexScreener timeout for {address}")
                return None
            except Exception as e:
                logger.error(f"DexScreener error for {address}: {e}")
                return None

    async def _get_cached(self, address: str) -> dict | None:
        """Check contract_cache collection. Returns None if not cached."""
        try:
            doc = await self.db["contract_cache"].find_one({"address": address.lower()})
            if not doc:
                return None

            cached_at = doc.get("cachedAt")
            if cached_at:
                age = (datetime.utcnow() - cached_at).total_seconds()
                if age > CACHE_TTL_SECONDS:
                    return None  # Expired

            return doc.get("data", {})
        except Exception:
            return None

    async def _set_cached(self, address: str, data: dict):
        """Store in contract_cache collection."""
        try:
            await self.db["contract_cache"].update_one(
                {"address": address.lower()},
                {
                    "$set": {
                        "address": address.lower(),
                        "data": data,
                        "cachedAt": datetime.utcnow(),
                    }
                },
                upsert=True,
            )
        except Exception as e:
            logger.error(f"Failed to cache contract {address}: {e}")
