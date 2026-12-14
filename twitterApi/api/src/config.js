/**
 * Configuration — loads from environment variables.
 */
module.exports = {
  PORT: parseInt(process.env.API_PORT || '3200', 10),
  NODE_ENV: process.env.NODE_ENV || 'development',
  BASE_URL: process.env.BASE_URL || 'http://localhost:3200',

  // MongoDB
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://localhost:27017/twitterapi',

  // Redis
  REDIS_URL: process.env.REDIS_URL || 'redis://localhost:6379',
  REDIS_PREFIX: process.env.REDIS_PREFIX || 'twapi:',

  // Admin
  ADMIN_API_KEY: process.env.ADMIN_API_KEY || 'admin_dev_key_change_me',

  // JWT
  JWT_SECRET: process.env.JWT_SECRET || 'sentinelct_jwt_secret_change_in_production',

  // Encryption (AES-256-CBC for API key storage)
  ENCRYPTION_KEY: process.env.ENCRYPTION_KEY || '',
  ENCRYPTION_IV: process.env.ENCRYPTION_IV || '',

  // Telegram alerts
  TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN || '',
  TELEGRAM_ADMIN_CHAT_ID: process.env.TELEGRAM_ADMIN_CHAT_ID || '',

  // SMTP (Gmail)
  SMTP_HOST: process.env.SMTP_HOST || 'smtp.gmail.com',
  SMTP_PORT: parseInt(process.env.SMTP_PORT || '587', 10),
  SMTP_USER: process.env.SMTP_USER || '',
  SMTP_PASS: process.env.SMTP_PASS || '',
  FROM_EMAIL: process.env.FROM_EMAIL || 'support.sentinelct@gmail.com',

  // reCAPTCHA
  RECAPTCHA_SECRET_KEY: process.env.RECAPTCHA_SECRET_KEY || '',

  // Rate limit tiers based on lifetime spending (sorted highest first)
  // One lookup → rateLimit (per-min), burst (per-sec), concurrent (scrape slots)
  RATE_TIERS: [
    { minSpent: 2500, rateLimit: 2000, burst: 100, concurrent: 100 },
    { minSpent: 1250, rateLimit: 1000, burst: 60,  concurrent: 60 },
    { minSpent: 500,  rateLimit: 500,  burst: 35,  concurrent: 40 },
    { minSpent: 250,  rateLimit: 300,  burst: 20,  concurrent: 25 },
    { minSpent: 100,  rateLimit: 150,  burst: 12,  concurrent: 15 },
    { minSpent: 50,   rateLimit: 100,  burst: 8,   concurrent: 10 },
    { minSpent: 5,    rateLimit: 60,   burst: 5,   concurrent: 5 },
    { minSpent: 0,    rateLimit: 30,   burst: 3,   concurrent: 3 },
  ],

  // Credit costs
  CREDITS: {
    tweet: parseInt(process.env.CREDIT_TWEET || '15', 10),
    profile: parseInt(process.env.CREDIT_PROFILE || '18', 10),
    follower: parseInt(process.env.CREDIT_FOLLOWER || '15', 10),
    search: parseInt(process.env.CREDIT_SEARCH || '15', 10),
    list: parseInt(process.env.CREDIT_LIST || '150', 10),
    minimum: parseInt(process.env.CREDIT_MINIMUM || '15', 10),
  },

  // Cache TTLs (seconds)
  CACHE_TTL: {
    user: parseInt(process.env.CACHE_TTL_USER || '300', 10),
    tweet: parseInt(process.env.CACHE_TTL_TWEET || '60', 10),
    search: parseInt(process.env.CACHE_TTL_SEARCH || '30', 10),
    timeline: parseInt(process.env.CACHE_TTL_TIMELINE || '120', 10),
    followers: parseInt(process.env.CACHE_TTL_FOLLOWERS || '600', 10),
  },

  // (Burst + concurrent limits are now part of RATE_TIERS above)

  // Global max pending scrapes across all keys
  GLOBAL_SCRAPE_LIMIT: 50,

  // Plan priority (higher = processed first when queue is contested)
  PLAN_PRIORITY: {
    enterprise: 4,
    pro: 3,
    starter: 2,
    free: 1,
  },

  // Scrape request timeout (ms)
  SCRAPE_TIMEOUT: parseInt(process.env.SCRAPE_TIMEOUT || '15000', 10),

  // Monitor plan limits
  PLAN_MONITOR_LIMITS: {
    free: 5,
    starter: 50,
    pro: 500,
    enterprise: 5000,
  },

  // Monthly credit allocations
  PLAN_CREDITS: {
    free: 100,       // per day, renewed
    starter: 2000000,
    pro: 6000000,
    enterprise: 20000000,
  },

  // Crypto Payment System
  PAYMENT: {
    SEED_PHRASE: process.env.PAYMENT_SEED_PHRASE || '',
    MAIN_WALLET_EVM: process.env.MAIN_WALLET_EVM || '',
    MAIN_WALLET_SOL: process.env.MAIN_WALLET_SOL || '',
    COINGECKO_API: process.env.COINGECKO_API || 'https://api.coingecko.com/api/v3',

    // RPC endpoints (public, no API key needed)
    RPC: {
      eth: 'https://ethereum-rpc.publicnode.com',
      base: 'https://base-rpc.publicnode.com',
      bsc: 'https://bsc-rpc.publicnode.com',
      avax: 'https://avalanche-c-chain-rpc.publicnode.com',
      sol: 'https://solana-rpc.publicnode.com',
    },

    // USDC contract addresses (6 decimals on all chains)
    USDC: {
      eth: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
      base: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
      sol: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
    },

    // CoinGecko IDs for price lookups
    COINGECKO_IDS: {
      eth: 'ethereum',
      bsc: 'binancecoin',
      avax: 'avalanche-2',
      sol: 'solana',
      usdc: 'usd-coin',
    },

    // Chain metadata
    CHAINS: {
      eth: { name: 'Ethereum', nativeSymbol: 'ETH', type: 'evm', chainId: 1, decimals: 18 },
      base: { name: 'Base', nativeSymbol: 'ETH', type: 'evm', chainId: 8453, decimals: 18 },
      bsc: { name: 'BNB Chain', nativeSymbol: 'BNB', type: 'evm', chainId: 56, decimals: 18 },
      avax: { name: 'Avalanche', nativeSymbol: 'AVAX', type: 'evm', chainId: 43114, decimals: 18 },
      sol: { name: 'Solana', nativeSymbol: 'SOL', type: 'sol', decimals: 9 },
    },

    // Supported chain+token combos
    SUPPORTED_TOKENS: {
      eth: ['native', 'usdc'],
      base: ['usdc'],
      bsc: ['native'],
      avax: ['native'],
      sol: ['native', 'usdc'],
    },

    // Credit packs (matches frontend)
    PACKS: [
      { id: 'pack_1', price: 4.99, credits: 1100000, label: '1.1M' },
      { id: 'pack_2', price: 24.99, credits: 5500000, label: '5.5M' },
      { id: 'pack_3', price: 49.99, credits: 11000000, label: '11M' },
      { id: 'pack_4', price: 99.99, credits: 22000000, label: '22M' },
      { id: 'pack_5', price: 249.99, credits: 55000000, label: '55M' },
      { id: 'pack_6', price: 499.99, credits: 110000000, label: '110M' },
      { id: 'pack_7', price: 1249.99, credits: 275000000, label: '275M' },
      { id: 'pack_8', price: 2499.99, credits: 660000000, label: '660M' },
    ],

    // Payment expiry (ms)
    EXPIRY_MS: 30 * 60 * 1000, // 30 minutes

    // Monitor interval (ms)
    MONITOR_INTERVAL: 15 * 1000, // 15 seconds

    // Sweep interval (ms)
    SWEEP_INTERVAL: 60 * 60 * 1000, // 1 hour
  },
};

/**
 * Get rate limit tier based on lifetime spending.
 * Returns { rateLimit, burst, concurrent } for the highest matching tier.
 */
function getRateTier(totalSpent) {
  const tiers = module.exports.RATE_TIERS;
  for (const tier of tiers) {
    if (totalSpent >= tier.minSpent) {
      return { rateLimit: tier.rateLimit, burst: tier.burst, concurrent: tier.concurrent };
    }
  }
  return { rateLimit: 30, burst: 3, concurrent: 3 };
}

module.exports.getRateTier = getRateTier;
