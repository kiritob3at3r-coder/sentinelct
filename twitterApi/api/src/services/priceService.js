const config = require('../config');
const log = require('../utils/logger');

const { PAYMENT } = config;
const CACHE_KEY = `${config.REDIS_PREFIX}prices`;
const CACHE_TTL = 60; // 60 seconds

let _redis = null;

function init(redis) {
  _redis = redis;
}

/**
 * Fetch token prices from CoinGecko (cached in Redis for 60s).
 * Returns { ethereum: { usd: N }, binancecoin: { usd: N }, ... }
 */
async function getPrices() {
  // Try Redis cache first
  if (_redis) {
    try {
      const cached = await _redis.get(CACHE_KEY);
      if (cached) return JSON.parse(cached);
    } catch (err) {
      log.warn('[PriceService] Redis cache read failed', { message: err.message });
    }
  }

  const ids = Object.values(PAYMENT.COINGECKO_IDS).join(',');
  const url = `${PAYMENT.COINGECKO_API}/simple/price?ids=${ids}&vs_currencies=usd`;

  const res = await fetch(url, {
    headers: { 'Accept': 'application/json' },
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) {
    throw new Error(`CoinGecko API error: ${res.status}`);
  }

  const prices = await res.json();

  // Cache in Redis
  if (_redis) {
    try {
      await _redis.set(CACHE_KEY, JSON.stringify(prices), 'EX', CACHE_TTL);
    } catch (err) {
      log.warn('[PriceService] Redis cache write failed', { message: err.message });
    }
  }

  return prices;
}

/**
 * Calculate the crypto amount needed for a given USD price.
 * USDC is 1:1 with USD. Native tokens use current market price.
 *
 * @param {number} priceUsd - Price in USD
 * @param {string} chain - Chain identifier (eth, base, bsc, avax, sol)
 * @param {string} token - Token type ('native' or 'usdc')
 * @returns {{ amount: string, tokenPrice: number|null, symbol: string }}
 */
async function calculateCryptoAmount(priceUsd, chain, token) {
  const chainMeta = PAYMENT.CHAINS[chain];

  if (token === 'usdc') {
    return {
      amount: priceUsd.toFixed(2),
      tokenPrice: 1,
      symbol: 'USDC',
    };
  }

  // Native token — look up price
  const prices = await getPrices();
  const geckoId = PAYMENT.COINGECKO_IDS[chain];
  const tokenPrice = prices[geckoId]?.usd;

  if (!tokenPrice) {
    throw new Error(`Price not available for ${chain}`);
  }

  const rawAmount = priceUsd / tokenPrice;
  // Precision: 8 decimals for native tokens
  const amount = rawAmount.toFixed(8);

  return {
    amount,
    tokenPrice,
    symbol: chainMeta.nativeSymbol,
  };
}

module.exports = { init, getPrices, calculateCryptoAmount };
