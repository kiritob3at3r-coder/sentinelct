/**
 * DexScreener API lookup with Redis caching and rate limiting.
 * Ported from API enrichmentService.js
 */

const { getRedis } = require('./redis');
const log = require('../utils/logger')('DexLookup');

const REDIS_PREFIX = 'tgbot:';
const DEX_RATE_KEY = `${REDIS_PREFIX}dex_rate`;
const DEX_RATE_MAX = 30; // max 30 req/min
const DEX_CACHE_TTL = 300; // 5 minutes

/**
 * Lookup token data on DexScreener.
 * Returns { name, symbol, priceUsd, marketCap, liquidity, chain, pairAddress, dexUrl } or null.
 */
async function lookupDexScreener(address) {
  const redis = getRedis();
  if (!redis || !address) return null;

  const cacheKey = `${REDIS_PREFIX}dex:${address}`;

  try {
    // Check cache
    const cached = await redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    // Rate limit check
    const currentRate = await redis.get(DEX_RATE_KEY);
    if (currentRate && parseInt(currentRate, 10) >= DEX_RATE_MAX) {
      return null;
    }

    // Increment rate counter (1 minute window)
    const pipeline = redis.pipeline();
    pipeline.incr(DEX_RATE_KEY);
    pipeline.expire(DEX_RATE_KEY, 60);
    await pipeline.exec();

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);

    const res = await fetch(`https://api.dexscreener.com/latest/dex/tokens/${address}`, {
      signal: controller.signal,
      headers: { 'Accept': 'application/json' },
    });
    clearTimeout(timeout);

    if (!res.ok) return null;

    const json = await res.json();
    const pairs = json.pairs;
    if (!pairs || pairs.length === 0) return null;

    // Pick the pair with highest liquidity
    const best = pairs.sort((a, b) => (b.liquidity?.usd || 0) - (a.liquidity?.usd || 0))[0];

    const result = {
      name: best.baseToken?.name || null,
      symbol: best.baseToken?.symbol || null,
      priceUsd: best.priceUsd || null,
      marketCap: best.marketCap || best.fdv || null,
      liquidity: best.liquidity?.usd || null,
      chain: best.chainId || null,
      pairAddress: best.pairAddress || null,
      dexUrl: best.url || null,
    };

    await redis.set(cacheKey, JSON.stringify(result), 'EX', DEX_CACHE_TTL);
    return result;
  } catch (err) {
    if (err.name !== 'AbortError') {
      log.error('DexScreener lookup failed', { address, error: err.message });
    }
    return null;
  }
}

module.exports = { lookupDexScreener };
