/**
 * Pure regex contract detection — ported from API enrichmentService.js
 * No external dependencies, <1ms execution.
 */

const CRYPTO_KEYWORDS = [
  'pump', 'token', 'contract', 'ca', 'mint', 'launch', 'presale',
  'airdrop', 'dex', 'swap', 'buy', 'sol', 'eth', 'bnb', 'memecoin',
  'ticker', 'moonshot', 'raydium', 'jupiter', 'uniswap', 'pancakeswap',
  'crypto', 'defi', 'nft', 'blockchain', 'web3', 'altcoin', 'shitcoin',
  'rugpull', 'rug', 'snipe', 'gem', 'alpha', 'degen',
];

const CRYPTO_KEYWORDS_RE = new RegExp(`\\b(${CRYPTO_KEYWORDS.join('|')})\\b`, 'i');

// Ethereum/Base/BSC: 0x + 40 hex chars
const ETH_RE = /0x[a-fA-F0-9]{40}/g;
// Solana Base58: 32-44 chars of [1-9A-HJ-NP-Za-km-z]
const SOL_RE = /[1-9A-HJ-NP-Za-km-z]{32,44}/g;

const URL_CONTRACT_PATTERNS = [
  // pump.fun/<address> or pump.fun/coin/<address>
  { re: /pump\.fun\/(?:coin\/)?([1-9A-HJ-NP-Za-km-z]{32,44})/i, chain: 'solana' },
  // dexscreener.com/<chain>/<address>
  { re: /dexscreener\.com\/[a-z]+\/([1-9A-HJ-NP-Za-km-z]{32,44}|0x[a-fA-F0-9]{40})/i, chain: null },
  // birdeye.so/token/<address>
  { re: /birdeye\.so\/token\/([1-9A-HJ-NP-Za-km-z]{32,44})/i, chain: 'solana' },
  // defined.fi/<chain>/<address>
  { re: /defined\.fi\/[a-z]+\/(0x[a-fA-F0-9]{40}|[1-9A-HJ-NP-Za-km-z]{32,44})/i, chain: null },
  // raydium.io with address
  { re: /raydium\.io\/.*?([1-9A-HJ-NP-Za-km-z]{32,44})/i, chain: 'solana' },
  // etherscan.io/token/<address>
  { re: /etherscan\.io\/(?:token|address)\/(0x[a-fA-F0-9]{40})/i, chain: 'ethereum' },
  // bscscan.com/token/<address>
  { re: /bscscan\.com\/(?:token|address)\/(0x[a-fA-F0-9]{40})/i, chain: 'bsc' },
  // basescan.org/token/<address>
  { re: /basescan\.org\/(?:token|address)\/(0x[a-fA-F0-9]{40})/i, chain: 'base' },
  // solscan.io/token/<address>
  { re: /solscan\.io\/(?:token|account)\/([1-9A-HJ-NP-Za-km-z]{32,44})/i, chain: 'solana' },
  // arbiscan.io/token/<address>
  { re: /arbiscan\.io\/(?:token|address)\/(0x[a-fA-F0-9]{40})/i, chain: 'arbitrum' },
  // gmgn.ai with address
  { re: /gmgn\.ai\/[a-z]+\/token\/([1-9A-HJ-NP-Za-km-z]{32,44}|0x[a-fA-F0-9]{40})/i, chain: null },
  // jup.ag/swap/<address>
  { re: /jup\.ag\/.*?([1-9A-HJ-NP-Za-km-z]{32,44})/i, chain: 'solana' },
];

// Common English words that match Base58 pattern but aren't Solana addresses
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
 * Returns [{ address, chain, source: 'text'|'url' }]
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
      const expanded = typeof urlObj === 'string' ? urlObj : (urlObj.expandedUrl || urlObj.url || '');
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

module.exports = { detectContracts, hasCryptoKeywords };
