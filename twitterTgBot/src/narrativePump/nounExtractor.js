/**
 * Extract candidate token names from tweet text.
 * Returns an array of lowercase candidate strings.
 */

const COMMON_WORDS = require('./commonWords');
const { MAX_CANDIDATES_PER_TWEET, MIN_WORD_LENGTH } = require('./config');

// Patterns to strip before extraction
const URL_RE = /https?:\/\/\S+/g;
const MENTION_RE = /@\w+/g;
const ETH_ADDR_RE = /0x[a-fA-F0-9]{40}/g;
const SOL_ADDR_RE = /[1-9A-HJ-NP-Za-km-z]{32,44}/g;
const PURE_NUMBER_RE = /^\d+$/;

/**
 * Extract candidate token names from tweet text.
 * @param {string} text - Raw tweet text
 * @returns {string[]} - Deduplicated lowercase candidates
 */
function extractCandidates(text) {
  if (!text || typeof text !== 'string') return [];

  const candidates = new Set();

  // 1. $TICKER cashtags (highest priority)
  const cashtagRe = /\$([A-Za-z][A-Za-z0-9]{1,19})/g;
  let m;
  while ((m = cashtagRe.exec(text)) !== null) {
    const tag = m[1].toLowerCase();
    if (tag.length >= MIN_WORD_LENGTH && !isCommon(tag)) {
      candidates.add(tag);
    }
  }

  // Clean text: remove URLs, mentions, hex addresses
  let clean = text
    .replace(URL_RE, ' ')
    .replace(MENTION_RE, ' ')
    .replace(ETH_ADDR_RE, ' ')
    .replace(cashtagRe, ' ');

  // 2. Title Case words not in common dictionary
  // Match words that start with uppercase followed by lowercase (e.g., "Asteroid")
  const titleCaseRe = /\b([A-Z][a-z]{2,})\b/g;
  while ((m = titleCaseRe.exec(clean)) !== null) {
    const word = m[1].toLowerCase();
    if (word.length >= MIN_WORD_LENGTH && !isCommon(word)) {
      candidates.add(word);
    }
  }

  // 3. ALL-CAPS words >= MIN_WORD_LENGTH chars (e.g., "DOGE")
  const capsRe = /\b([A-Z]{3,})\b/g;
  while ((m = capsRe.exec(clean)) !== null) {
    const word = m[1].toLowerCase();
    if (!isCommon(word) && !PURE_NUMBER_RE.test(m[1])) {
      candidates.add(word);
    }
  }

  // 4. Two-word proper noun phrases (e.g., "Asteroid Shiba")
  const phraseRe = /\b([A-Z][a-z]{2,})\s+([A-Z][a-z]{2,})\b/g;
  while ((m = phraseRe.exec(clean)) !== null) {
    const w1 = m[1].toLowerCase();
    const w2 = m[2].toLowerCase();
    // Only add phrase if at least one word is uncommon
    if (!isCommon(w1) || !isCommon(w2)) {
      const phrase = `${w1} ${w2}`;
      candidates.add(phrase);
    }
  }

  // 5. #hashtags >= MIN_WORD_LENGTH not in dictionary
  const hashtagRe = /#([A-Za-z][A-Za-z0-9]{2,})/g;
  while ((m = hashtagRe.exec(text)) !== null) {
    const tag = m[1].toLowerCase();
    if (tag.length >= MIN_WORD_LENGTH && !isCommon(tag)) {
      candidates.add(tag);
    }
  }

  // Return up to MAX_CANDIDATES_PER_TWEET
  return [...candidates].slice(0, MAX_CANDIDATES_PER_TWEET);
}

function isCommon(word) {
  return COMMON_WORDS.has(word);
}

module.exports = { extractCandidates };
