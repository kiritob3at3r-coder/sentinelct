const { getChainLinks } = require('../utils/links');
const { formatNumber } = require('../utils/telegram');

/**
 * Format alert messages for Telegram (HTML parse mode).
 * Returns { text, opts } where opts includes parse_mode: 'HTML'.
 */

function formatTweetAlert(tweet, user, trackedAccount) {
  const author = tweet.authorUsername || tweet.author_username || 'unknown';
  const tweetId = tweet.tweetId || tweet.tweet_id || tweet.id;
  const tweetUrl = `https://x.com/${author}/status/${tweetId}`;
  // Strip trailing t.co media URLs from content (media will be shown visually)
  const rawContent = (tweet.content || tweet.text || '').replace(/\s*https:\/\/t\.co\/\w+\s*$/g, '').trim();
  const content = esc(rawContent);
  const latency = computeLatency(tweet);
  // Extract media for visual display
  const tweetMedia = (tweet.media || []).filter(m => m.url);

  // Determine tweet type
  let type = 'tweet';
  let icon = '🟢';
  let extra = '';

  if (tweet.retweetedTweetId || tweet.type === 'retweet') {
    type = 'retweet';
    icon = '🔁';
    const rtAuthor = tweet.retweetedUsername || tweet.retweeted_username || '';
    if (rtAuthor) extra = ` ${xLink(rtAuthor)}`;
  } else if (tweet.quotedTweetId || tweet.type === 'quote') {
    type = 'quote';
    icon = '💬';
    const qtAuthor = tweet.quotedUsername || tweet.quoted_username || '';
    if (qtAuthor) extra = ` ${xLink(qtAuthor)}`;
  } else if (tweet.inReplyToTweetId || tweet.type === 'reply') {
    type = 'reply';
    icon = '↩️';
    const replyTo = tweet.inReplyToUsername || tweet.in_reply_to_username || '';
    if (replyTo) extra = ` ${xLink(replyTo)}`;
  }

  // Check for contracts
  const crypto = tweet.crypto || {};
  const contracts = crypto.contracts || [];
  const hasContract = crypto.hasContract || contracts.length > 0;

  if (hasContract && contracts.length > 0) {
    const effectiveContracts = user?.ocrEnabled === false
      ? contracts.filter(c => c.source !== 'ocr' && c.source !== 'image_ocr')
      : contracts;

    if (effectiveContracts.length > 0) {
      icon = '🚨';
      type = 'contract';
      if (effectiveContracts.some(c => c.source === 'ocr' || c.source === 'image_ocr')) {
        type = 'contract (OCR)';
      }
    }

    const contractLines = [];
    const inlineButtons = [];
    for (let contract of effectiveContracts) {
      // Flatten nested dexData if present (safety net for API-enriched contracts)
      contract = normalizeContract(contract);
      const sym = esc(contract.tokenSymbol || contract.symbol || '???');
      const chain = contract.chain || 'unknown';
      const price = contract.priceUsd ? `$${contract.priceUsd}` : 'N/A';
      const liq = contract.liquidity ? `$${formatNumber(contract.liquidity)}` : 'N/A';
      const mcap = contract.marketCap ? `$${formatNumber(contract.marketCap)}` : 'N/A';

      contractLines.push(
        `\n💰 $${sym}`,
        `├ Chain: ${capitalize(chain)}`,
        `├ Price: ${price}`,
        `├ Liq: ${liq}`,
        `├ MCap: ${mcap}`,
      );

      const links = getChainLinks(chain, contract.address || contract.contractAddress);
      if (links) {
        inlineButtons.push([
          { text: 'DexScreener', url: links.dexscreener },
          { text: 'GMGN', url: links.gmgn },
        ]);
        inlineButtons.push([
          { text: links.explorerName, url: links.explorer },
          { text: links.dexName, url: links.dex },
        ]);
      }
    }

    const header = `${icon} ${xLink(author)} · ${type}`;
    const text = [
      header,
      '',
      truncate(content, 800),
      contractLines.join('\n'),
    ].filter(s => s !== null).join('\n');

    const profileUrl = `https://x.com/${encodeURIComponent(author)}`;
    inlineButtons.push([
      { text: '🔗 View Tweet', url: tweetUrl },
      { text: '👤 Profile', url: profileUrl },
    ]);

    return { text, media: tweetMedia, opts: { parse_mode: 'HTML', reply_markup: { inline_keyboard: inlineButtons } } };
  }

  // Standard tweet (no contract)
  const header = `${icon} ${xLink(author)} · ${type}${extra}`;

  // Quoted content
  let quotedBlock = '';
  if ((tweet.quotedTweetId || tweet.type === 'quote') && tweet.quotedContent) {
    const qtAuthor = tweet.quotedUsername || tweet.quoted_username || '';
    quotedBlock = `\n\n&gt; ${qtAuthor ? xLink(qtAuthor) + ': ' : ''}${esc(truncate(tweet.quotedContent, 500))}`;
  }

  const profileUrl = `https://x.com/${encodeURIComponent(author)}`;
  const text = [
    header,
    '',
    truncate(content, 800) + quotedBlock,
  ].filter(s => s !== null).join('\n');

  return { text, media: tweetMedia, opts: { parse_mode: 'HTML', reply_markup: { inline_keyboard: [[{ text: '🔗 View Tweet', url: tweetUrl }, { text: '👤 Profile', url: profileUrl }]] } } };
}

function formatDeletedAlert(data) {
  const author = data.authorUsername || data.author_username || 'unknown';
  const tweetId = data.tweetId || data.tweet_id || '';
  const original = esc(data.content || data.text || '(content unavailable)');
  const elapsed = data.tweetCreatedAt ? timeSince(data.tweetCreatedAt) : '';
  const tweetUrl = tweetId ? `https://x.com/${author}/status/${tweetId}` : '';

  const text = [
    `🗑️ ${xLink(author)} · deleted${elapsed ? ` · ${elapsed} after posting` : ''}`,
    '',
    truncate(original, 800),
    '',
    tweetUrl ? `🔗 ${tweetUrl}` : null,
  ].filter(s => s !== null).join('\n');

  return { text, opts: { parse_mode: 'HTML' } };
}

function formatProfileChange(data) {
  const username = data.username || 'unknown';
  const changes = data.changes || {};
  const lines = [`👤 ${xLink(username)} · profile change`, ''];

  if (changes.name) lines.push(`Name: ${esc(changes.name.old)} → ${esc(changes.name.new)}`);
  if (changes.bio) lines.push(`Bio: "${esc(truncate(changes.bio.old, 60))}" → "${esc(truncate(changes.bio.new, 60))}"`);
  if (changes.avatar) lines.push('Avatar: Changed ✓');
  if (changes.location) lines.push(`Location: ${esc(changes.location.old)} → ${esc(changes.location.new)}`);

  return { text: lines.join('\n'), opts: { parse_mode: 'HTML' } };
}

function formatSuspension(data) {
  const username = data.username || 'unknown';
  const type = data.type === 'deactivated' ? 'deactivated' : 'suspended';
  const text = [
    `⚠️ ${xLink(username)} · ${type}`,
    '',
    'This account is no longer accessible on Twitter.',
  ].join('\n');
  return { text, opts: { parse_mode: 'HTML' } };
}

function formatPinChange(data) {
  const username = data.username || 'unknown';
  const pinContent = esc(data.content || data.text || '');
  const tweetUrl = data.tweetUrl || (data.tweetId ? `https://x.com/${username}/status/${data.tweetId}` : '');

  const lines = [`📌 ${xLink(username)} · pinned tweet changed`];
  if (pinContent) {
    lines.push('', truncate(pinContent, 200));
  }
  if (tweetUrl) {
    lines.push('', `🔗 ${tweetUrl}`);
  }

  return { text: lines.join('\n'), opts: { parse_mode: 'HTML' } };
}

// ── Helpers ──────────────────────────────────────────────────────

/** Flatten nested dexData into top-level fields if present. */
function normalizeContract(c) {
  if (!c.dexData) return c;
  const d = c.dexData;
  return {
    ...c,
    symbol: c.symbol || d.symbol,
    tokenSymbol: c.tokenSymbol || d.symbol,
    priceUsd: c.priceUsd || d.priceUsd,
    marketCap: c.marketCap || d.marketCap,
    liquidity: c.liquidity || d.liquidity,
    chain: c.chain || d.chain,
    dexData: undefined,
  };
}

/** Escape HTML entities for Telegram HTML parse mode. */
function esc(text) {
  if (!text) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/** Create a clickable @username link to Twitter profile. */
function xLink(username) {
  const safe = esc(username);
  return `<a href="https://x.com/${encodeURIComponent(username)}">@${safe}</a>`;
}

function truncate(text, max) {
  if (!text) return '';
  return text.length > max ? text.slice(0, max) + '...' : text;
}

function capitalize(str) {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}

/**
 * Compute detection latency string (e.g., "0ms", "1.2s", "5s").
 */
function computeLatency(tweet) {
  if (tweet.latencyMs != null && tweet.latencyMs >= 0) {
    return formatMs(tweet.latencyMs);
  }
  const created = tweet.tweetCreatedAt ? parseDate(tweet.tweetCreatedAt) : null;
  const detected = tweet.detectedAt ? parseDate(tweet.detectedAt) : null;
  if (created && detected) {
    const diff = detected.getTime() - created.getTime();
    return diff >= 0 ? formatMs(diff) : '0ms';
  }
  return '';
}

function formatMs(ms) {
  if (ms < 1000) return `${Math.round(ms)}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${Math.floor(ms / 60000)}m`;
}

function parseDate(val) {
  if (val instanceof Date) return val;
  let str = String(val);
  if (!str.endsWith('Z') && !str.includes('+') && !str.includes('T')) {
    str = str.replace(' ', 'T') + 'Z';
  }
  const d = new Date(str);
  return isNaN(d.getTime()) ? null : d;
}

function timeSince(date) {
  const d = parseDate(date);
  if (!d) return '';
  const diff = Date.now() - d.getTime();
  if (diff < 0) return '0s';
  if (diff < 60000) return `${Math.floor(diff / 1000)}s`;
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h`;
  return `${Math.floor(diff / 86400000)}d`;
}

module.exports = {
  formatTweetAlert,
  formatDeletedAlert,
  formatProfileChange,
  formatSuspension,
  formatPinChange,
};
