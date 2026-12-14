const { execFile } = require('child_process');
const { createHash } = require('crypto');
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const config = require('../config');
const log = require('../utils/logger');

const REDIS_PREFIX = config.REDIS_PREFIX || 'twapi:';
const DEX_RATE_KEY = `${REDIS_PREFIX}dex_rate`;
const DEX_RATE_MAX = 30; // max 30 req/min to DexScreener

const CRYPTO_KEYWORDS = [
  'pump', 'token', 'contract', 'ca', 'mint', 'launch', 'presale',
  'airdrop', 'dex', 'swap', 'buy', 'sol', 'eth', 'bnb', 'memecoin',
  'ticker', 'moonshot', 'raydium', 'jupiter', 'uniswap', 'pancakeswap',
];

const CRYPTO_KEYWORDS_RE = new RegExp(`\\b(${CRYPTO_KEYWORDS.join('|')})\\b`, 'i');

// Solana Base58: 32-44 chars of [1-9A-HJ-NP-Za-km-z]
const SOL_RE = /[1-9A-HJ-NP-Za-km-z]{32,44}/g;
// Ethereum/Base: 0x + 40 hex chars
const ETH_RE = /0x[a-fA-F0-9]{40}/g;

// URL patterns for crypto platforms
const URL_CONTRACT_PATTERNS = [
  // pump.fun/<address>
  { re: /pump\.fun\/(?:coin\/)?([1-9A-HJ-NP-Za-km-z]{32,44})/i, chain: 'solana' },
  // dexscreener.com/<chain>/<address>
  { re: /dexscreener\.com\/[a-z]+\/([1-9A-HJ-NP-Za-km-z]{32,44}|0x[a-fA-F0-9]{40})/i, chain: null },
  // birdeye.so/token/<address>
  { re: /birdeye\.so\/token\/([1-9A-HJ-NP-Za-km-z]{32,44})/i, chain: 'solana' },
  // defined.fi/<chain>/<address>
  { re: /defined\.fi\/[a-z]+\/(0x[a-fA-F0-9]{40}|[1-9A-HJ-NP-Za-km-z]{32,44})/i, chain: null },
  // raydium.io with address
  { re: /raydium\.io\/.*?([1-9A-HJ-NP-Za-km-z]{32,44})/i, chain: 'solana' },
];

// Common English words that match the Base58 pattern but aren't Solana addresses
const SOLANA_FALSE_POSITIVES = new Set([
  'the', 'that', 'this', 'with', 'from', 'your', 'have', 'will',
  'been', 'just', 'they', 'what', 'when', 'were', 'them', 'then',
  'than', 'each', 'make', 'like', 'long', 'look', 'many', 'some',
  'time', 'very', 'made', 'after', 'also', 'back', 'come', 'good',
  'into', 'know', 'most', 'much', 'only', 'over', 'such', 'take',
]);

/**
 * Check if text contains crypto-related keywords.
 */
function hasCryptoKeywords(text) {
  if (!text) return false;
  return CRYPTO_KEYWORDS_RE.test(text);
}

/**
 * Detect contract addresses from text and URLs.
 * Returns [{address, chain, source:'text'|'url'}]
 */
function detectContracts(text, urls) {
  const contracts = [];
  const seen = new Set();

  if (text) {
    // Ethereum/Base addresses from text
    const ethMatches = text.match(ETH_RE) || [];
    for (const addr of ethMatches) {
      const lower = addr.toLowerCase();
      if (!seen.has(lower)) {
        seen.add(lower);
        contracts.push({ address: addr, chain: 'ethereum', source: 'text' });
      }
    }

    // Solana addresses from text
    const solMatches = text.match(SOL_RE) || [];
    for (const addr of solMatches) {
      if (addr.length < 32 || SOLANA_FALSE_POSITIVES.has(addr.toLowerCase())) continue;
      // Heuristic: real Solana addresses are 32-44 chars and mix upper+lower+digits
      const hasUpper = /[A-Z]/.test(addr);
      const hasLower = /[a-z]/.test(addr);
      const hasDigit = /[0-9]/.test(addr);
      if (addr.length >= 38 || (hasUpper && hasLower && hasDigit)) {
        if (!seen.has(addr)) {
          seen.add(addr);
          contracts.push({ address: addr, chain: 'solana', source: 'text' });
        }
      }
    }
  }

  // Extract from URLs
  if (urls && Array.isArray(urls)) {
    for (const urlObj of urls) {
      const expanded = urlObj.expandedUrl || urlObj.url || '';
      for (const pattern of URL_CONTRACT_PATTERNS) {
        const m = expanded.match(pattern.re);
        if (m && m[1]) {
          const addr = m[1];
          const addrKey = addr.startsWith('0x') ? addr.toLowerCase() : addr;
          if (!seen.has(addrKey)) {
            seen.add(addrKey);
            let chain = pattern.chain;
            if (!chain) {
              chain = addr.startsWith('0x') ? 'ethereum' : 'solana';
            }
            contracts.push({ address: addr, chain, source: 'url' });
          }
        }
      }
    }
  }

  return contracts;
}

/**
 * Lookup token data on DexScreener with Redis caching and rate limiting.
 */
async function lookupDexScreener(address, redis) {
  if (!redis || !address) return null;

  const cacheKey = `${REDIS_PREFIX}dex:${address}`;

  try {
    // Check cache
    const cached = await redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    // Rate limit check
    const currentRate = await redis.get(DEX_RATE_KEY);
    if (currentRate && parseInt(currentRate, 10) >= DEX_RATE_MAX) {
      return null; // rate limited, skip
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

    // Cache for 5 minutes
    await redis.set(cacheKey, JSON.stringify(result), 'EX', 300);
    return result;
  } catch (err) {
    if (err.name !== 'AbortError') {
      log.error('[Enrichment] DexScreener lookup failed', { address, error: err.message });
    }
    return null;
  }
}

/**
 * OCR an image URL: download, preprocess with sharp, run Tesseract.
 */
async function ocrImage(imageUrl, redis) {
  if (!imageUrl) return null;

  const hash = createHash('sha256').update(imageUrl).digest('hex');
  const cacheKey = `${REDIS_PREFIX}ocr:${hash}`;

  try {
    // Check cache
    if (redis) {
      const cached = await redis.get(cacheKey);
      if (cached !== null) return cached || null; // empty string means "no text found"
    }

    // Download image
    const controller = new AbortController();
    const dlTimeout = setTimeout(() => controller.abort(), 4000);

    const res = await fetch(imageUrl, { signal: controller.signal });
    clearTimeout(dlTimeout);

    if (!res.ok) return null;

    const buffer = Buffer.from(await res.arrayBuffer());

    // Preprocess with sharp: grayscale, normalize, resize
    const processed = await sharp(buffer)
      .grayscale()
      .normalize()
      .resize({ width: 1500, withoutEnlargement: true })
      .png()
      .toBuffer();

    // Write to tmp
    const tmpFile = path.join('/tmp', `ocr_${hash}.png`);
    fs.writeFileSync(tmpFile, processed);

    // Run Tesseract
    const ocrText = await new Promise((resolve, reject) => {
      execFile('/usr/bin/tesseract', [tmpFile, 'stdout'], { timeout: 4000 }, (err, stdout) => {
        // Clean up tmp file
        try { fs.unlinkSync(tmpFile); } catch {}
        if (err) return reject(err);
        resolve(stdout.trim());
      });
    });

    // Cache for 10 minutes
    if (redis) {
      await redis.set(cacheKey, ocrText || '', 'EX', 600);
    }

    return ocrText || null;
  } catch (err) {
    if (err.name !== 'AbortError') {
      log.error('[Enrichment] OCR failed', { imageUrl, error: err.message });
    }
    return null;
  }
}

/**
 * Main enrichment pipeline. Called by StreamService before pushing tweets to clients.
 * Returns the tweet data with an attached `crypto` field.
 * Timeout: caller wraps with Promise.race (5s).
 */
async function enrichTweet(tweetData, redis) {
  const crypto = { contracts: [], ocrText: null };

  try {
    // Step 1: Detect contracts from tweet text and URLs
    const textContracts = detectContracts(
      tweetData.content,
      tweetData.urls,
    );

    if (textContracts.length > 0) {
      // Step 2: Lookup DexScreener for each contract (max 3)
      const toLookup = textContracts.slice(0, 3);
      const lookups = await Promise.all(
        toLookup.map(async (c) => {
          const dexData = await lookupDexScreener(c.address, redis);
          return { ...c, dexData };
        }),
      );
      crypto.contracts = lookups;
    } else {
      // Step 3: If no contracts in text, try OCR on images if crypto keywords present
      const hasPhotos = tweetData.media &&
        Array.isArray(tweetData.media) &&
        tweetData.media.some(m => m.type === 'photo');

      if (hasPhotos && hasCryptoKeywords(tweetData.content)) {
        const photoMedia = tweetData.media.find(m => m.type === 'photo');
        const ocrText = await ocrImage(photoMedia.url, redis);
        crypto.ocrText = ocrText;

        if (ocrText) {
          const ocrContracts = detectContracts(ocrText, null);
          if (ocrContracts.length > 0) {
            // Mark source as image_ocr
            const toLookup = ocrContracts.slice(0, 3).map(c => ({ ...c, source: 'image_ocr' }));
            const lookups = await Promise.all(
              toLookup.map(async (c) => {
                const dexData = await lookupDexScreener(c.address, redis);
                return { ...c, dexData };
              }),
            );
            crypto.contracts = lookups;
          }
        }
      }
    }
  } catch (err) {
    log.error('[Enrichment] enrichTweet error', { error: err.message });
  }

  return { ...tweetData, crypto };
}

module.exports = {
  enrichTweet,
  detectContracts,
  lookupDexScreener,
  ocrImage,
  hasCryptoKeywords,
};
