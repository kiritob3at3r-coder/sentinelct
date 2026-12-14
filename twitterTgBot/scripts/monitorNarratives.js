#!/usr/bin/env node
/**
 * Narrative Pump Monitor — runs for 2h, checks every 5min.
 * 1. Greps PM2 logs for new NP activity
 * 2. Fetches recent tweets from amplifier accounts
 * 3. Runs candidate extraction + DexScreener search to find missed signals
 * 4. Logs everything to stdout for review
 */

const { extractCandidates } = require('../src/narrativePump/nounExtractor');
const { MONITORED_USERNAMES, AMPLIFIER_USER_IDS_SET } = require('../src/narrativePump/monitoredAccounts');
const { ENABLED, AMPLIFIER_USER_IDS, MONITORED_USER_IDS } = require('../src/narrativePump/config');

const EXCLUDED_KEYWORDS = new Set(MONITORED_USERNAMES.map(u => u.toLowerCase()));

const API_URL = 'https://sentinel-ct.fun/v1';
const INTERNAL_API_KEY = process.env.INTERNAL_API_KEY;
if (!INTERNAL_API_KEY) throw new Error("Set INTERNAL_API_KEY before running this maintenance script.");

// Key accounts to check (amplifiers + top tier)
const CHECK_ACCOUNTS = [
  'elonmusk', 'realDonaldTrump', 'JDVance', 'DavidSacks',
  'VivekGRamaswamy', 'rookisaacman',
  'glennbeck', 'TuckerCarlson', 'joerogan', 'catturd2',
  'CollinRugg', 'MarioNawfal', 'cb_doge', 'MrBeast',
  'cz_binance', 'VitalikButerin', 'saylor', 'CryptoHayes',
  'wallstreetbets', 'WatcherGuru', 'unusual_whales',
];

const DURATION_MS = 2 * 60 * 60 * 1000; // 2 hours
const CHECK_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
const startTime = Date.now();
let lastCheckTime = Date.now();
let checkCount = 0;
const seenTweetIds = new Set();

function log(msg) {
  const ts = new Date().toISOString().slice(11, 19);
  console.log(`[${ts}] ${msg}`);
}

function logSection(title) {
  console.log(`\n${'─'.repeat(60)}`);
  log(title);
  console.log('─'.repeat(60));
}

async function fetchRecentTweets(username, limit = 5) {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(`${API_URL}/user/tweets?username=${username}&limit=${limit}`, {
      signal: controller.signal,
      headers: { 'x-api-key': INTERNAL_API_KEY },
    });
    clearTimeout(timeout);
    if (!res.ok) return [];
    const json = await res.json();
    return json.data?.tweets || json.data || json.tweets || [];
  } catch {
    return [];
  }
}

async function searchDex(query) {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(`https://api.dexscreener.com/latest/dex/search?q=${encodeURIComponent(query)}`, {
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!res.ok) return [];
    const json = await res.json();
    return (json.pairs || []).filter(p => {
      const liq = p.liquidity?.usd || 0;
      const mcap = p.marketCap || p.fdv || 0;
      const chain = p.chainId?.toLowerCase();
      return liq >= 1000 && mcap <= 1000000 && ['ethereum', 'base', 'solana', 'bsc'].includes(chain);
    }).slice(0, 3);
  } catch {
    return [];
  }
}

async function analyzeTweet(tweet, username) {
  const tweetId = tweet.tweetId || tweet.tweet_id || tweet.id;
  if (!tweetId || seenTweetIds.has(tweetId)) return null;
  seenTweetIds.add(tweetId);

  // Only tweets from the last 2 hours
  const tweetTime = new Date(tweet.tweetCreatedAt || tweet.created_at).getTime();
  if (Date.now() - tweetTime > 2 * 60 * 60 * 1000) return null;

  const text = tweet.content || tweet.text || '';
  if (!text.trim()) return null;

  const authorId = String(tweet.authorId || tweet.author_id || '');
  const isAmplifier = AMPLIFIER_USER_IDS.includes(authorId);
  const isMonitored = MONITORED_USER_IDS.has(authorId);

  // Check engagement (same logic as index.js)
  if (!isAmplifier && !isMonitored) {
    const views = tweet.engagement?.views || 0;
    const likes = tweet.engagement?.likes || 0;
    if (views < 100000 && likes < 5000) return null;
  }

  let candidates = extractCandidates(text);
  candidates = candidates.filter(c => !EXCLUDED_KEYWORDS.has(c));

  if (candidates.length === 0) return null;

  // Search DexScreener for each candidate (with delay)
  const matches = [];
  for (const c of candidates.slice(0, 4)) {
    const tokens = await searchDex(c);
    for (const t of tokens) {
      matches.push({
        candidate: c,
        symbol: t.baseToken?.symbol,
        chain: t.chainId,
        mcap: t.marketCap || t.fdv || 0,
        liq: t.liquidity?.usd || 0,
        vol: t.volume?.h24 || 0,
        pairCreatedAt: t.pairCreatedAt,
      });
    }
    await sleep(300);
  }

  return {
    tweetId,
    author: username,
    isAmplifier,
    isMonitored,
    type: tweet.type || (tweet.inReplyToTweetId ? 'reply' : 'tweet'),
    views: tweet.engagement?.views || 0,
    likes: tweet.engagement?.likes || 0,
    text: text.slice(0, 150),
    candidates,
    dexMatches: matches,
    wouldAlert: matches.length > 0,
    tweetAge: `${Math.floor((Date.now() - tweetTime) / 60000)}m ago`,
  };
}

async function checkCycle() {
  checkCount++;
  const elapsed = Math.floor((Date.now() - startTime) / 60000);
  logSection(`CHECK #${checkCount} (${elapsed}min elapsed)`);

  // Check PM2 logs for NP entries since last check
  try {
    const { execSync } = require('child_process');
    const logs = execSync('pm2 logs sentinelct-tgbot --lines 200 --nostream 2>&1', { encoding: 'utf8', timeout: 5000 });
    const npLines = logs.split('\n').filter(l => l.includes('NarrativePump') || l.includes('NP:'));
    if (npLines.length > 0) {
      log('📋 Recent NP activity in PM2 logs:');
      for (const line of npLines.slice(-10)) {
        // Extract just the message part
        const match = line.match(/\[INFO\].*$/);
        if (match) log(`  ${match[0]}`);
      }
    } else {
      log('📋 No NP activity in recent PM2 logs');
    }
  } catch {}

  // Check all accounts each cycle (21 accounts, ~10sec each = ~3.5min per cycle)
  const batch = CHECK_ACCOUNTS;

  let qualifying = 0;
  let withMatches = 0;

  for (const username of batch) {
    const tweets = await fetchRecentTweets(username, 5);
    for (const tweet of tweets) {
      const result = await analyzeTweet(tweet, username);
      if (!result) continue;

      qualifying++;
      if (result.dexMatches.length > 0) withMatches++;

      const matchStr = result.dexMatches.length > 0
        ? result.dexMatches.map(m => `${m.symbol}(${m.chain}, mcap:$${Math.round(m.mcap/1000)}K, liq:$${Math.round(m.liq/1000)}K)`).join(', ')
        : 'none';

      const icon = result.dexMatches.length > 0 ? '🟢' : '⚪';
      log(`${icon} @${result.author} [${result.type}] ${result.tweetAge}`);
      log(`  Views: ${result.views.toLocaleString()} | Likes: ${result.likes.toLocaleString()} | Amp: ${result.isAmplifier}`);
      log(`  Text: "${result.text}"`);
      log(`  Candidates: [${result.candidates.join(', ')}]`);
      log(`  DexMatches: ${matchStr}`);
    }
    await sleep(500);
  }

  log(`\nCycle summary: checked ${batch.length} accounts, ${qualifying} qualifying tweets, ${withMatches} with token matches`);
  log(`Accounts checked: ${batch.join(', ')}`);
  log(`Next batch in 5min...`);
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

async function main() {
  logSection('NARRATIVE PUMP MONITOR — 2h session started');
  log(`Monitoring ${CHECK_ACCOUNTS.length} accounts, checking every 5min`);
  log(`Duration: 2 hours (until ${new Date(Date.now() + DURATION_MS).toISOString().slice(11, 19)})`);
  log(`NP module enabled: ${ENABLED}`);

  // Initial check
  await checkCycle();

  // Schedule checks
  const interval = setInterval(async () => {
    if (Date.now() - startTime >= DURATION_MS) {
      logSection('SESSION COMPLETE — 2 hours elapsed');
      log(`Total checks: ${checkCount}`);
      log(`Total tweets analyzed: ${seenTweetIds.size}`);
      clearInterval(interval);
      process.exit(0);
    }
    await checkCycle().catch(err => log(`ERROR: ${err.message}`));
  }, CHECK_INTERVAL_MS);
}

main().catch(err => {
  console.error('Fatal:', err);
  process.exit(1);
});
