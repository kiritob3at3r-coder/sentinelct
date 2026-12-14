require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

module.exports = {
  // Telegram
  TG_BOT_TOKEN: process.env.TG_BOT_TOKEN,
  ADMIN_TELEGRAM_ID: parseInt(process.env.ADMIN_TELEGRAM_ID || '0', 10),

  // API
  INTERNAL_API_KEY: process.env.INTERNAL_API_KEY,
  ADMIN_API_KEY: process.env.ADMIN_API_KEY,
  STREAM_URL: process.env.STREAM_URL || 'wss://sentinel-ct.fun/v1/stream',
  API_URL: process.env.API_URL || 'https://sentinel-ct.fun/v1',

  // MongoDB
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://localhost:27017/twitterapi',

  // Redis
  REDIS_URL: process.env.REDIS_URL || 'redis://localhost:6379',
  REDIS_PREFIX: 'tgbot:',

  // Payments
  PAYMENT_SEED_PHRASE: process.env.PAYMENT_SEED_PHRASE,
  MAIN_WALLET_EVM: process.env.MAIN_WALLET_EVM,
  MAIN_WALLET_SOL: process.env.MAIN_WALLET_SOL,
  COINGECKO_API: process.env.COINGECKO_API || 'https://api.coingecko.com/api/v3',

  // Encryption
  AES_KEY: process.env.AES_KEY,

  // Server
  PORT: parseInt(process.env.PORT || '3300', 10),
  NODE_ENV: process.env.NODE_ENV || 'development',
  TMA_URL: process.env.TMA_URL || 'https://sentinel-ct.fun/tgbot/tma/',

  // Plans
  PLANS: {
    trial:   { accounts: 10,  price: 0,   label: 'Trial (48h)',       duration: 48 * 60 * 60 * 1000 },
    starter: { accounts: 25,  price: 15,  label: 'Starter',           duration: 30 * 24 * 60 * 60 * 1000 },
    hunter:  { accounts: 75,  price: 45,  label: 'Hunter',            duration: 30 * 24 * 60 * 60 * 1000 },
    alpha:   { accounts: 200, price: 99,  label: 'Alpha',             duration: 30 * 24 * 60 * 60 * 1000 },
    whale:   { accounts: 500, price: 199, label: 'Whale',             duration: 30 * 24 * 60 * 60 * 1000 },
  },

  // Extra account packs
  EXTRA_PACKS: [
    { count: 5,   price: 5 },
    { count: 10,  price: 10 },
    { count: 50,  price: 45 },
    { count: 100, price: 85 },
    { count: 250, price: 199 },
    { count: 500, price: 375 },
  ],

  // Payment infrastructure
  PAYMENT: {
    SEED_PHRASE: process.env.PAYMENT_SEED_PHRASE,
    MAIN_WALLET_EVM: process.env.MAIN_WALLET_EVM,
    MAIN_WALLET_SOL: process.env.MAIN_WALLET_SOL,
    MONITOR_INTERVAL: 15000, // 15 seconds
    SWEEP_INTERVAL: 60 * 60 * 1000, // 1 hour
    EXPIRY_MINUTES: 30,
    RPC: {
      eth: 'https://ethereum-rpc.publicnode.com',
      base: 'https://base-rpc.publicnode.com',
      bsc: 'https://bsc-rpc.publicnode.com',
      avax: 'https://avalanche-c-chain-rpc.publicnode.com',
      sol: 'https://solana-rpc.publicnode.com',
    },
    USDC: {
      eth: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
      base: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
      sol: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
    },
    SUPPORTED_TOKENS: {
      ethereum: ['native', 'usdc'],
      base: ['usdc'],
      bsc: ['native'],
      avalanche: ['native'],
      solana: ['native', 'usdc'],
    },
    TOKEN_SYMBOLS: {
      ethereum: { native: 'ETH', usdc: 'USDC' },
      base: { native: 'ETH', usdc: 'USDC' },
      bsc: { native: 'BNB', usdc: 'USDC' },
      avalanche: { native: 'AVAX', usdc: 'USDC' },
      solana: { native: 'SOL', usdc: 'USDC' },
    },
    COINGECKO_IDS: {
      ethereum: 'ethereum',
      base: 'ethereum',
      bsc: 'binancecoin',
      avalanche: 'avalanche-2',
      solana: 'solana',
    },
    // Map callback chain names to RPC keys
    CHAIN_TO_RPC: {
      ethereum: 'eth',
      base: 'base',
      bsc: 'bsc',
      avalanche: 'avax',
      solana: 'sol',
    },
  },

  // Notification defaults
  NOTIFICATION_DEFAULTS: {
    tweets: true,
    retweets: false,
    quotes: true,
    replies: false,
    deleted: false,
    photos: true,
    videos: true,
    contracts: true,
    profileChanges: true,
    suspensions: true,
    pinChanges: false,
    narrativePumps: true,
  },
};
