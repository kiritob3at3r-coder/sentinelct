/**
 * Narrative Pump Detection — Main Orchestrator.
 *
 * Detects when a viral tweet mentions a noun/name matching a low-cap token.
 * Hooks into handleTweet() as an async follow-up (same pattern as OCR).
 */

const { ENABLED, AMPLIFIER_USER_IDS, MONITORED_USER_IDS, MONITORED_USERNAMES, MIN_VIEWS, MIN_LIKES } = require('./config');
const { extractCandidates } = require('./nounExtractor');
const { searchDexScreener } = require('./dexMatcher');
const { scorePump } = require('./scorer');
const { formatNarrativePump } = require('./formatter');
const { registerWatch } = require('./narrativeWatch');
const { getRedis } = require('../services/redis');
const { getQueue } = require('../alerts/queue');
const TgUser = require('../models/TgUser');
const { API_URL, INTERNAL_API_KEY } = require('../config');
const log = require('../utils/logger')('NarrativePump');

const NP_DEDUP_TTL = 600; // 10 minutes

// Monitored account usernames should never be candidates — "elon", "trump" etc. always match existing tokens
const EXCLUDED_KEYWORDS = new Set(MONITORED_USERNAMES.map(u => u.toLowerCase()));

/**
 * Main entry point — called from dispatcher after handleTweet().
 * @param {Object} tweetData - The tweet data from the stream
 */
async function narrativePumpCheck(tweetData) {
  if (!ENABLED) return;

  const authorId = tweetData.authorId || tweetData.author_id || '';
  const authorIdStr = String(authorId);
  const isAmplifier = AMPLIFIER_USER_IDS.includes(authorIdStr);
  const isMonitored = MONITORED_USER_IDS.has(authorIdStr);

  // ── Step 1: Qualify ──
  // Amplifiers and monitored accounts always qualify (engagement is near-zero on fresh tweets)
  if (!isAmplifier && !isMonitored) {
    const views = tweetData.engagement?.views || 0;
    const likes = tweetData.engagement?.likes || 0;
    if (views < MIN_VIEWS && likes < MIN_LIKES) return;
  }

  const tweetId = tweetData.tweetId || tweetData.tweet_id || tweetData.id;
  const author = (tweetData.authorUsername || tweetData.author_username || '').toLowerCase();

  log.info('Qualifying tweet for narrative pump check', { tweetId, author, isAmplifier, isMonitored });

  // ── Step 2: Get text to analyze ──
  let textToAnalyze = tweetData.content || tweetData.text || '';
  let parentTweet = null;

  // For amplifier replies, fetch the parent tweet text
  if (isAmplifier && (tweetData.inReplyToTweetId || tweetData.type === 'reply')) {
    const parentId = tweetData.inReplyToTweetId || tweetData.in_reply_to_tweet_id;
    if (parentId) {
      parentTweet = await fetchTweetDetail(parentId);
      if (parentTweet) {
        const parentText = parentTweet.content || parentTweet.text || '';
        textToAnalyze = `${parentText} ${textToAnalyze}`;
      }
    }
  }

  // For quotes, include quoted content
  if (tweetData.quotedContent) {
    textToAnalyze = `${textToAnalyze} ${tweetData.quotedContent}`;
  }

  if (!textToAnalyze.trim()) return;

  // Skip very short tweets — single words like "Hmm", "Yes", "No" are not narrative signals
  const cleanText = textToAnalyze.replace(/https?:\/\/\S+/g, '').replace(/@\w+/g, '').trim();
  if (cleanText.length < 20) return;

  // ── Step 3: Extract candidates ──
  let candidates = extractCandidates(textToAnalyze);
  // Filter out monitored account usernames — "elon", "trump" etc. always match existing tokens
  candidates = candidates.filter(c => !EXCLUDED_KEYWORDS.has(c));
  if (candidates.length === 0) return;

  log.info('Extracted candidates', { tweetId, candidates });

  // ── Step 4: Pattern A — Search DexScreener for existing tokens ──
  const triggerTweet = parentTweet || tweetData;
  const amplifierTweet = parentTweet ? tweetData : null;

  const allMatches = [];
  const seenAddresses = new Set(); // Dedup tokens across candidate searches

  for (const candidate of candidates) {
    const tokens = await searchDexScreener(candidate);
    for (const token of tokens) {
      if (seenAddresses.has(token.address)) continue;
      seenAddresses.add(token.address);
      allMatches.push({ candidate, token });
    }
    // 200ms delay between searches to be respectful
    if (candidates.indexOf(candidate) < candidates.length - 1) {
      await sleep(200);
    }
  }

  // ── Step 5: Pattern A — Score and fan out existing token matches ──
  const patternAScored = [];

  if (allMatches.length > 0) {
    log.info('Found DexScreener matches', { tweetId, matchCount: allMatches.length });

    for (const { candidate, token } of allMatches) {
      const scoring = scorePump({
        tweet: triggerTweet,
        token,
        isAmplifier,
        amplifierTweet,
      });

      if (scoring.level === 'LOW') continue;

      patternAScored.push({ candidate, token, scoring });
    }

    if (patternAScored.length > 0) {
      patternAScored.sort((a, b) => b.scoring.score - a.scoring.score);
      // Cap at 1 alert per tweet — send only the top-scoring match
      const topMatches = patternAScored.slice(0, 1);

      log.info('Scored narrative pump matches', {
        tweetId,
        matches: topMatches.map(m => ({
          candidate: m.candidate,
          symbol: m.token.symbol,
          score: m.scoring.score,
          level: m.scoring.level,
          tokenAge: m.token.pairCreatedAt || 'unknown',
        })),
      });

      for (const match of topMatches) {
        await fanOutNarrativePump({
          tweetData,
          triggerTweet,
          amplifierTweet,
          token: match.token,
          scoring: match.scoring,
          tweetId,
          author,
        });
      }
    }
  }

  // ── Step 6: Pattern B — Register watch for new token deploys ──
  // Runs regardless of whether Pattern A found matches.
  // If no existing token, a new one may get deployed on Pump.fun within minutes.
  registerWatch({
    keywords: candidates,
    tweetData,
    triggerTweet,
    amplifierData: amplifierTweet,
    isAmplifier,
    patternAMatches: patternAScored,
  });
}

/**
 * Fan out a narrative pump alert to ALL users with notify_narrativePumps enabled.
 *
 * Narrative pumps are system-wide signals — a user tracking @elonmusk should get
 * alerts when Elon replies to @glennbeck, even if they don't track Glenn Beck.
 */
async function fanOutNarrativePump({ tweetData, triggerTweet, amplifierTweet, token, scoring, tweetId, author }) {
  // Query only PAID subscribers (no trial, no expired, no none)
  const users = await TgUser.find({
    alertsEnabled: true,
    notify_narrativePumps: { $ne: false },
    plan: { $in: ['starter', 'hunter', 'alpha', 'whale'] },
  }).lean();

  if (users.length === 0) return;

  const queue = getQueue();
  const redis = getRedis();
  let sent = 0;

  for (const user of users) {
    // Subscription expiry check
    if (user.subscriptionExpiresAt && user.subscriptionExpiresAt < new Date()) continue;

    const tgId = user.telegramId;

    // Dedup: tweetId + tokenAddress + userId
    if (redis) {
      const dedupKey = `tgbot:dedup:np:${tweetId}:${token.address}:${tgId}`;
      const set = await redis.set(dedupKey, '1', 'EX', NP_DEDUP_TTL, 'NX');
      if (set === null) continue; // already sent
    }

    const { text, opts } = formatNarrativePump({
      trigger: triggerTweet,
      amplifier: amplifierTweet,
      token,
      scoring,
    });

    queue.enqueue(user, text, opts, 15); // priority 15 (higher than contracts at 10)
    sent++;

    TgUser.updateOne(
      { telegramId: tgId },
      { $inc: { totalAlertsReceived: 1 } }
    ).catch(() => {});
  }

  if (sent > 0) {
    log.info('Narrative pump alert sent', {
      author,
      tweetId,
      symbol: token.symbol,
      score: scoring.score,
      sentTo: sent,
    });
  }
}

/**
 * Fetch a tweet's details via the REST API.
 * Used to get parent tweet content for amplifier replies.
 */
async function fetchTweetDetail(tweetId) {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    const url = `${API_URL}/tweet/detail?tweetId=${tweetId}`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'Accept': 'application/json',
        'x-api-key': INTERNAL_API_KEY,
      },
    });
    clearTimeout(timeout);

    if (!res.ok) return null;

    const json = await res.json();
    return json.data || json;
  } catch (err) {
    if (err.name !== 'AbortError') {
      log.error('Failed to fetch tweet detail', { tweetId, error: err.message });
    }
    return null;
  }
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

module.exports = { narrativePumpCheck };
