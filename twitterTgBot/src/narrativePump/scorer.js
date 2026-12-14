/**
 * Scoring system for narrative pump signals.
 * Returns a score 0-100 with level classification.
 */

const { SCORE_THRESHOLD_HIGH, SCORE_THRESHOLD_MEDIUM } = require('./config');

/**
 * Score a narrative pump candidate.
 * @param {Object} params
 * @param {Object} params.tweet - The trigger tweet data
 * @param {Object} params.token - DexScreener token data
 * @param {boolean} params.isAmplifier - Whether the tweet author is an amplifier account
 * @param {Object} [params.amplifierTweet] - The amplifier's tweet (if different from trigger)
 * @returns {{ score: number, level: string, breakdown: Object }}
 */
function scorePump({ tweet, token, isAmplifier, amplifierTweet }) {
  const breakdown = {};
  let score = 0;

  // ── Tweet virality (most important — how many eyeballs saw this) ──
  const views = tweet.engagement?.views || 0;
  if (views > 1000000) {
    score += 25;
    breakdown.views = '+25 (>1M views)';
  } else if (views > 500000) {
    score += 20;
    breakdown.views = '+20 (>500K views)';
  } else if (views > 100000) {
    score += 15;
    breakdown.views = '+15 (>100K views)';
  } else if (views > 50000) {
    score += 10;
    breakdown.views = '+10 (>50K views)';
  }

  // ── Amplifier scoring ──
  if (isAmplifier && amplifierTweet) {
    score += 15;
    breakdown.amplifier = '+15 (amplifier engaged)';
  } else if (isAmplifier) {
    score += 10;
    breakdown.amplifier = '+10 (amplifier account)';
  }

  // ── Token market cap (lower = more room to pump) ──
  const mcap = token.marketCap || 0;
  if (mcap > 0 && mcap < 50000) {
    score += 15;
    breakdown.mcap = '+15 (mcap < $50K)';
  } else if (mcap > 0 && mcap < 200000) {
    score += 10;
    breakdown.mcap = '+10 (mcap < $200K)';
  } else if (mcap > 0 && mcap < 500000) {
    score += 5;
    breakdown.mcap = '+5 (mcap < $500K)';
  }

  // ── Liquidity (enough to trade but not saturated) ──
  const liq = token.liquidity || 0;
  if (liq >= 1000 && liq < 50000) {
    score += 10;
    breakdown.liquidity = '+10 (tradeable, liq $1K-$50K)';
  } else if (liq >= 50000 && liq < 200000) {
    score += 5;
    breakdown.liquidity = '+5 (moderate liq $50K-$200K)';
  }

  // ── Name match quality (exact symbol match = strongest signal) ──
  const sym = (token.symbol || '').toLowerCase();
  const name = (token.name || '').toLowerCase();
  // This is a rough heuristic — if symbol is short and matches, it's a direct ticker
  if (sym.length <= 6) {
    score += 10;
    breakdown.nameMatch = '+10 (short ticker match)';
  }

  // ── Social presence ──
  const info = token.info || {};
  const hasSocials = info.socials?.length > 0 || info.websites?.length > 0;
  if (hasSocials) {
    score += 5;
    breakdown.socials = '+5 (has socials/website)';
  }

  // Cap at 100
  score = Math.min(score, 100);

  // Determine level
  let level;
  if (score >= SCORE_THRESHOLD_HIGH) {
    level = 'HIGH';
  } else if (score >= SCORE_THRESHOLD_MEDIUM) {
    level = 'MEDIUM';
  } else {
    level = 'LOW';
  }

  return { score, level, breakdown };
}

/**
 * Score a Pattern B (Narrative Watch) candidate — newly deployed token.
 * Different scoring matrix: speed matters more, lower thresholds.
 * @param {Object} params
 * @param {Object} params.tweet - The trigger tweet data (the viral tweet)
 * @param {Object} params.token - DexScreener token data (includes pairCreatedAt, txns)
 * @param {boolean} params.isAmplifier - Whether an amplifier account was involved
 * @param {string} params.keyword - The keyword that matched
 * @param {number} params.watchCreatedAt - Timestamp when the watch was registered
 * @returns {{ score: number, level: string, breakdown: Object }}
 */
function scorePatternB({ tweet, token, isAmplifier, keyword, watchCreatedAt }) {
  const { NARRATIVE_WATCH } = require('./config');
  const breakdown = {};
  let score = 0;

  // ── View-based scoring ──
  const views = tweet.engagement?.views || 0;
  if (views > 500000) {
    score += 25;
    breakdown.views = '+25 (>500K views)';
  } else if (views > 100000) {
    score += 15;
    breakdown.views = '+15 (>100K views)';
  }

  // ── Amplifier scoring ──
  if (isAmplifier) {
    score += 25;
    breakdown.amplifier = '+25 (amplifier engaged)';
  }

  // ── Name match quality ──
  const tokenName = (token.name || '').toLowerCase();
  const tokenSymbol = (token.symbol || '').toLowerCase();
  const kw = (keyword || '').toLowerCase();
  if (tokenSymbol === kw || tokenName === kw) {
    score += 20;
    breakdown.nameMatch = '+20 (exact match)';
  } else {
    score += 10;
    breakdown.nameMatch = '+10 (fuzzy match)';
  }

  // ── Deploy timing (relative to watch registration = viral tweet time) ──
  if (token.pairCreatedAt && watchCreatedAt) {
    const deployedAt = new Date(token.pairCreatedAt).getTime();
    const diff = deployedAt - watchCreatedAt;
    if (diff > 0 && diff < 10 * 60 * 1000) {
      score += 15;
      breakdown.timing = '+15 (deployed < 10m after tweet)';
    } else if (diff > 0 && diff < 30 * 60 * 1000) {
      score += 10;
      breakdown.timing = '+10 (deployed < 30m after tweet)';
    }
  }

  // ── Has socials/website ──
  const info = token.info || {};
  const hasSocials = info.socials?.length > 0 || info.websites?.length > 0;
  if (hasSocials) {
    score += 10;
    breakdown.socials = '+10 (has socials/website)';
  }

  // ── Traction (mcap > $10K means people are buying) ──
  const mcap = token.marketCap || 0;
  if (mcap > 10000) {
    score += 10;
    breakdown.traction = '+10 (mcap > $10K)';
  }

  // ── Multiple buys already happening ──
  const buys = token.txns?.h24?.buys || token.txns?.h1?.buys || 0;
  if (buys > 5) {
    score += 5;
    breakdown.buys = '+5 (multiple buys)';
  }

  score = Math.min(score, 100);

  let level;
  if (score > NARRATIVE_WATCH.SCORE_THRESHOLD_HIGH) {
    level = 'HIGH';
  } else if (score > NARRATIVE_WATCH.SCORE_THRESHOLD_MEDIUM) {
    level = 'MEDIUM';
  } else {
    level = 'LOW';
  }

  return { score, level, breakdown };
}

module.exports = { scorePump, scorePatternB };
