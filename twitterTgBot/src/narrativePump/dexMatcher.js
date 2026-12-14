/**
 * DexScreener search for narrative pump candidates.
 * Searches by name/symbol, filters for low-cap tokens.
 */

const { getRedis } = require('../services/redis');
const log = require('../utils/logger')('NP:DexMatcher');
const {
  DEX_SEARCH_RATE_MAX,
  DEX_SEARCH_CACHE_TTL,
  MAX_MARKET_CAP,
  MAX_LIQUIDITY,
  MAX_VOLUME_24H,
  VALID_CHAINS,
} = require('./config');

const REDIS_PREFIX = 'tgbot:np:';
const RATE_KEY = `${REDIS_PREFIX}dex_search_rate`;

/**
 * Search DexScreener for tokens matching a query string.
 * Rate-limited and cached via Redis.
 * @param {string} query - Candidate name to search
 * @returns {Array} - Filtered token matches
 */
async function searchDexScreener(query) {
  if (!query || typeof query !== 'string') return [];

  const redis = getRedis();
  const normalized = query.toLowerCase().trim();
  const cacheKey = `${REDIS_PREFIX}dex_search:${normalized}`;

  try {
    // Check cache
    if (redis) {
      const cached = await redis.get(cacheKey);
      if (cached) return JSON.parse(cached);
    }

    // Rate limit check
    if (redis) {
      const currentRate = await redis.get(RATE_KEY);
      if (currentRate && parseInt(currentRate, 10) >= DEX_SEARCH_RATE_MAX) {
        log.warn('DexScreener search rate limit hit', { query: normalized });
        return [];
      }

      const pipeline = redis.pipeline();
      pipeline.incr(RATE_KEY);
      pipeline.expire(RATE_KEY, 60);
      await pipeline.exec();
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    const url = `https://api.dexscreener.com/latest/dex/search?q=${encodeURIComponent(normalized)}`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'Accept': 'application/json' },
    });
    clearTimeout(timeout);

    if (!res.ok) {
      log.warn('DexScreener search failed', { query: normalized, status: res.status });
      return [];
    }

    const json = await res.json();
    const pairs = json.pairs || [];

    const filtered = filterPumpCandidates(pairs, normalized);

    // Cache result
    if (redis) {
      await redis.set(cacheKey, JSON.stringify(filtered), 'EX', DEX_SEARCH_CACHE_TTL);
    }

    return filtered;
  } catch (err) {
    if (err.name !== 'AbortError') {
      log.error('DexScreener search error', { query: normalized, error: err.message });
    }
    return [];
  }
}

/**
 * Filter DexScreener pairs for pump candidates:
 * - Low market cap, liquidity, and volume
 * - Valid chain
 * - Name/symbol matches the query
 */
const MIN_LIQUIDITY = 1000;   // $1K minimum — below this the token is untradeable
const MIN_MARKET_CAP = 25000; // $25K minimum — filter out dead tokens
const MIN_VOLUME_24H = 10000; // $10K minimum — filter out dormant tokens

function filterPumpCandidates(pairs, query) {
  const validChainSet = new Set(VALID_CHAINS);
  const results = [];
  const seenAddresses = new Set();

  for (const pair of pairs) {
    const chain = pair.chainId?.toLowerCase();
    if (!chain || !validChainSet.has(chain)) continue;

    const mcap = pair.marketCap || pair.fdv || 0;
    const liq = pair.liquidity?.usd || 0;
    const vol = pair.volume?.h24 || 0;

    if (mcap > MAX_MARKET_CAP || liq > MAX_LIQUIDITY || vol > MAX_VOLUME_24H) continue;

    // Skip untradeable/dead/dormant tokens
    if (liq < MIN_LIQUIDITY) continue;
    if (mcap > 0 && mcap < MIN_MARKET_CAP) continue;
    if (vol < MIN_VOLUME_24H) continue;

    const baseToken = pair.baseToken || {};
    const symbol = (baseToken.symbol || '').toLowerCase();
    const name = (baseToken.name || '').toLowerCase();
    const address = baseToken.address;

    if (!address || seenAddresses.has(address)) continue;

    // Match: exact symbol, word-boundary name match, or symbol containment
    if (!matchesQuery(query, symbol, name)) continue;

    seenAddresses.add(address);

    results.push({
      address: address,
      symbol: baseToken.symbol || '???',
      name: baseToken.name || '',
      chain: chain,
      priceUsd: pair.priceUsd || null,
      marketCap: mcap || null,
      liquidity: liq || null,
      volume24h: vol || null,
      pairCreatedAt: pair.pairCreatedAt || null,
      pairAddress: pair.pairAddress || null,
      dexUrl: pair.url || null,
      info: pair.info || null,
    });

    if (results.length >= 5) break;
  }

  // Sort by highest liquidity first (most tradeable = most relevant)
  results.sort((a, b) => (b.liquidity || 0) - (a.liquidity || 0));

  return results;
}

/**
 * Check if a query matches a token's symbol or name.
 */
function matchesQuery(query, symbol, name) {
  // Exact symbol match (strongest signal)
  if (symbol === query) return true;

  // Exact word match in token name
  const words = name.split(/\s+/);
  for (const word of words) {
    if (word === query) return true;
  }

  // Symbol contains query only if query is >= 4 chars (avoid "liv" matching "delivery")
  if (query.length >= 4 && symbol.includes(query)) return true;

  return false;
}

/**
 * Raw DexScreener search for Pattern B (Narrative Watch).
 * Same rate limiting, shorter cache (60s), returns pairs with pairCreatedAt and txns.
 * Does NOT apply Pattern A's mcap/liq/vol filters — caller does its own filtering.
 * @param {string} query - Candidate name to search
 * @returns {Array} - Lightly filtered token matches with pairCreatedAt
 */
async function searchDexRaw(query) {
  if (!query || typeof query !== 'string') return [];

  const redis = getRedis();
  const normalized = query.toLowerCase().trim();
  const cacheKey = `${REDIS_PREFIX}dex_raw:${normalized}`;

  try {
    // Check cache (60s for Pattern B polling)
    if (redis) {
      const cached = await redis.get(cacheKey);
      if (cached) return JSON.parse(cached);
    }

    // Rate limit check (shared with Pattern A)
    if (redis) {
      const currentRate = await redis.get(RATE_KEY);
      if (currentRate && parseInt(currentRate, 10) >= DEX_SEARCH_RATE_MAX) {
        return [];
      }

      const pipeline = redis.pipeline();
      pipeline.incr(RATE_KEY);
      pipeline.expire(RATE_KEY, 60);
      await pipeline.exec();
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    const url = `https://api.dexscreener.com/latest/dex/search?q=${encodeURIComponent(normalized)}`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'Accept': 'application/json' },
    });
    clearTimeout(timeout);

    if (!res.ok) return [];

    const json = await res.json();
    const pairs = json.pairs || [];

    // Light filtering — just name match, return with pairCreatedAt
    const results = [];
    const seen = new Set();

    for (const pair of pairs) {
      const baseToken = pair.baseToken || {};
      const symbol = (baseToken.symbol || '').toLowerCase();
      const name = (baseToken.name || '').toLowerCase();
      const address = baseToken.address;

      if (!address || seen.has(address)) continue;
      if (!matchesQuery(normalized, symbol, name)) continue;

      seen.add(address);

      results.push({
        address,
        symbol: baseToken.symbol || '???',
        name: baseToken.name || '',
        chain: pair.chainId?.toLowerCase() || null,
        priceUsd: pair.priceUsd || null,
        marketCap: pair.marketCap || pair.fdv || null,
        liquidity: pair.liquidity?.usd || null,
        volume24h: pair.volume?.h24 || null,
        pairAddress: pair.pairAddress || null,
        pairCreatedAt: pair.pairCreatedAt || null,
        dexUrl: pair.url || null,
        info: pair.info || null,
        txns: pair.txns || null,
      });

      if (results.length >= 20) break;
    }

    // Cache for 60s (shorter than Pattern A's 5min)
    if (redis) {
      await redis.set(cacheKey, JSON.stringify(results), 'EX', 60);
    }

    return results;
  } catch (err) {
    if (err.name !== 'AbortError') {
      log.error('DexScreener raw search error', { query: normalized, error: err.message });
    }
    return [];
  }
}

module.exports = { searchDexScreener, searchDexRaw, filterPumpCandidates };
