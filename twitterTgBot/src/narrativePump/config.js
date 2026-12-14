/**
 * Narrative Pump detection configuration.
 * Thresholds, rate limits, and scoring parameters.
 */

const { MONITORED_USER_IDS, AMPLIFIER_USER_IDS_SET, MONITORED_USERNAMES } = require('./monitoredAccounts');

module.exports = {
  ENABLED: process.env.NP_ENABLED !== 'false',

  // Amplifier accounts — their engagement BOOSTS confidence score
  AMPLIFIER_USER_IDS: [...AMPLIFIER_USER_IDS_SET],

  // All monitored accounts — bypass engagement thresholds (curated high-influence list)
  MONITORED_USER_IDS,

  // Monitored usernames — for system-level WebSocket subscriptions
  MONITORED_USERNAMES,

  // Engagement thresholds for non-amplifier tweets
  MIN_VIEWS: 100000,
  MIN_LIKES: 5000,

  // Token filters — only match low-cap tokens
  MAX_MARKET_CAP: 1000000,
  MAX_LIQUIDITY: 500000,
  MAX_VOLUME_24H: 50000,

  // Valid chains to consider
  VALID_CHAINS: ['ethereum', 'base', 'solana', 'bsc'],

  // Scoring thresholds
  SCORE_THRESHOLD_HIGH: 60,
  SCORE_THRESHOLD_MEDIUM: 40,

  // DexScreener search rate limit
  DEX_SEARCH_RATE_MAX: 20,       // requests per minute
  DEX_SEARCH_CACHE_TTL: 300,     // 5 minutes

  // Candidate extraction limits
  MAX_CANDIDATES_PER_TWEET: 8,
  MIN_WORD_LENGTH: 3,

  // Pattern B — Narrative Watch (new token deploys)
  NARRATIVE_WATCH: {
    ENABLED: process.env.NP_WATCH_ENABLED !== 'false',
    TTL_MS: 4 * 60 * 60 * 1000,                // 4 hours
    POLL_INTERVAL_MS: 45 * 1000,                // 45 seconds
    MAX_ACTIVE_WATCHES: 10,                     // don't accumulate too many
    MAX_KEYWORDS_PER_WATCH: 8,                  // cap keywords from one tweet
    NEW_TOKEN_MAX_AGE_MS: 4 * 60 * 60 * 1000,  // only match tokens created within watch window
    NEW_TOKEN_MAX_MCAP: 2_000_000,              // $2M max market cap for new deploys
    TARGET_CHAINS: ['solana'],                  // Pump.fun tokens primarily
    SCORE_THRESHOLD_HIGH: 50,
    SCORE_THRESHOLD_MEDIUM: 30,
  },
};
