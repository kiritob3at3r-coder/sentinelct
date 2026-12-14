/**
 * Format narrative pump alerts for Telegram.
 * HTML parse mode with inline keyboard buttons.
 */

const { getChainLinks } = require('../utils/links');
const { formatNumber } = require('../utils/telegram');

/**
 * Format a narrative pump alert.
 * @param {Object} params
 * @param {Object} params.trigger - The trigger tweet data
 * @param {Object} [params.amplifier] - The amplifier tweet data (if different from trigger)
 * @param {Object} params.token - DexScreener token match
 * @param {Object} params.scoring - { score, level, breakdown }
 * @returns {{ text: string, opts: Object }}
 */
function formatNarrativePump({ trigger, amplifier, token, scoring }) {
  const lines = [];

  // ── Level icon ──
  const levelIcon = scoring.level === 'HIGH' ? '🔴' : '🟡';

  // ── Header ──
  lines.push(`${levelIcon} <b>Narrative Pump Signal</b>`);
  lines.push('');

  // ── Trigger section ──
  const triggerAuthor = trigger.authorUsername || trigger.author_username || 'unknown';
  const triggerViews = trigger.engagement?.views || 0;
  const triggerLikes = trigger.engagement?.likes || 0;
  const triggerRts = trigger.engagement?.retweets || 0;
  const triggerText = trigger.content || trigger.text || '';
  const triggerTweetId = trigger.tweetId || trigger.tweet_id || trigger.id;

  lines.push(`🐦 <b>Trigger:</b> ${xLink(triggerAuthor)}`);
  if (triggerViews || triggerLikes) {
    const stats = [];
    if (triggerViews) stats.push(`👁️ ${formatNum(triggerViews)}`);
    if (triggerLikes) stats.push(`❤️ ${formatNum(triggerLikes)}`);
    if (triggerRts) stats.push(`🔁 ${formatNum(triggerRts)}`);
    lines.push(stats.join('  '));
  }
  if (triggerText) {
    lines.push(`"${esc(truncate(triggerText, 200))}"`);
  }

  // ── Amplifier section (if different from trigger) ──
  if (amplifier && amplifier !== trigger) {
    const ampAuthor = amplifier.authorUsername || amplifier.author_username || 'unknown';
    const ampType = (amplifier.inReplyToTweetId || amplifier.type === 'reply')
      ? 'replied' : 'quoted';
    lines.push('');
    lines.push(`⚡ <b>Amplifier:</b> ${xLink(ampAuthor)} ${ampType}`);
    const ampText = amplifier.content || amplifier.text || '';
    if (ampText) {
      lines.push(`"${esc(truncate(ampText, 120))}"`);
    }
  }

  // ── Token section ──
  lines.push('');
  const sym = esc(token.symbol || '???');
  const chain = token.chain || 'unknown';
  const mcap = token.marketCap ? `$${formatNumber(token.marketCap)}` : 'N/A';
  const liq = token.liquidity ? `$${formatNumber(token.liquidity)}` : 'N/A';
  const vol = token.volume24h != null ? `$${formatNumber(token.volume24h)}` : 'N/A';

  lines.push(`💰 <b>$${sym}</b>`);
  lines.push(`├ Chain: ${capitalize(chain)}`);
  lines.push(`├ CA: <code>${token.address}</code>`);
  lines.push(`├ MCap: ${mcap}`);
  lines.push(`├ Liq: ${liq}`);
  lines.push(`├ Vol 24h: ${vol}`);

  // Dormancy indicator
  if (token.volume24h != null && token.volume24h < 1000) {
    lines.push('├ 💤 Dormant (very low volume)');
  }

  // ── Confidence ──
  lines.push('');
  lines.push(`📊 Confidence: <b>${scoring.score}/100</b> ${levelIcon} ${scoring.level}`);

  // Time window
  const triggerCreated = trigger.tweetCreatedAt || trigger.createdAt;
  if (triggerCreated) {
    const elapsed = timeSince(triggerCreated);
    if (elapsed) lines.push(`⏱️ Trigger: ${elapsed} ago`);
  }

  // DYOR
  lines.push('');
  lines.push('⚠️ <i>DYOR — This is an automated signal, not financial advice.</i>');

  const text = lines.join('\n');

  // ── Inline buttons ──
  const buttons = [];

  const chainLinks = getChainLinks(chain, token.address);
  if (chainLinks) {
    buttons.push([
      { text: 'DexScreener', url: chainLinks.dexscreener },
      { text: 'GMGN', url: chainLinks.gmgn },
    ]);
    buttons.push([
      { text: chainLinks.explorerName, url: chainLinks.explorer },
      { text: chainLinks.dexName, url: chainLinks.dex },
    ]);
  }

  if (triggerTweetId) {
    const tweetUrl = `https://x.com/${encodeURIComponent(triggerAuthor)}/status/${triggerTweetId}`;
    buttons.push([{ text: '🔗 View Tweet', url: tweetUrl }]);
  }

  const opts = {
    parse_mode: 'HTML',
    reply_markup: { inline_keyboard: buttons },
  };

  return { text, opts };
}

// ── Helpers ──

function esc(text) {
  if (!text) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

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

function formatNum(n) {
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
  return String(n);
}

function timeSince(date) {
  const d = date instanceof Date ? date : new Date(String(date));
  if (isNaN(d.getTime())) return '';
  const diff = Date.now() - d.getTime();
  if (diff < 0) return '0s';
  if (diff < 60000) return `${Math.floor(diff / 1000)}s`;
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h`;
  return `${Math.floor(diff / 86400000)}d`;
}

/**
 * Format a Pattern B (Narrative Watch) alert — newly deployed token.
 * @param {Object} params
 * @param {Object} params.trigger - The trigger tweet data (viral tweet)
 * @param {Object} [params.amplifier] - The amplifier tweet data (if applicable)
 * @param {Object} params.token - DexScreener token match (includes pairCreatedAt)
 * @param {Object} params.scoring - { score, level, breakdown }
 * @param {number} params.watchCreatedAt - When the watch was registered
 * @param {Array} [params.patternAMatches] - Related Pattern A matches for cross-reference
 * @returns {{ text: string, opts: Object }}
 */
function formatNarrativeWatch({ trigger, amplifier, token, scoring, watchCreatedAt, patternAMatches }) {
  const lines = [];

  const levelIcon = scoring.level === 'HIGH' ? '🔴' : '🟡';

  // ── Header ──
  lines.push('🚀 <b>NARRATIVE TOKEN DEPLOYED</b>');
  lines.push('');

  // ── Deploy age ──
  let deployAge = '';
  if (token.pairCreatedAt) {
    const deployedAt = new Date(token.pairCreatedAt).getTime();
    if (watchCreatedAt && deployedAt > watchCreatedAt) {
      deployAge = formatDuration(deployedAt - watchCreatedAt);
      lines.push(`🆕 <b>NEW DEPLOY</b> — Token created ${deployAge} after trigger tweet`);
    } else {
      const ageMs = Date.now() - deployedAt;
      deployAge = formatDuration(ageMs);
      lines.push(`🆕 <b>NEW DEPLOY</b> — Token age: ${deployAge}`);
    }
  } else {
    lines.push('🆕 <b>NEW DEPLOY</b>');
  }
  lines.push('');

  // ── Trigger section ──
  const triggerAuthor = trigger.authorUsername || trigger.author_username || 'unknown';
  const triggerViews = trigger.engagement?.views || 0;
  const triggerLikes = trigger.engagement?.likes || 0;
  const triggerRts = trigger.engagement?.retweets || 0;
  const triggerText = trigger.content || trigger.text || '';
  const triggerTweetId = trigger.tweetId || trigger.tweet_id || trigger.id;

  lines.push(`🐦 <b>Trigger:</b> ${xLink(triggerAuthor)}`);
  if (triggerViews || triggerLikes) {
    const stats = [];
    if (triggerViews) stats.push(`👁️ ${formatNum(triggerViews)}`);
    if (triggerLikes) stats.push(`❤️ ${formatNum(triggerLikes)}`);
    if (triggerRts) stats.push(`🔁 ${formatNum(triggerRts)}`);
    lines.push(stats.join('  '));
  }
  if (triggerText) {
    lines.push(`"${esc(truncate(triggerText, 180))}"`);
  }

  // ── Amplifier section ──
  if (amplifier) {
    const ampAuthor = amplifier.authorUsername || amplifier.author_username || 'unknown';
    const ampType = (amplifier.inReplyToTweetId || amplifier.type === 'reply')
      ? 'replied' : 'quoted';
    lines.push('');
    lines.push(`⚡ <b>Amplifier:</b> ${xLink(ampAuthor)} ${ampType}`);
    const ampText = amplifier.content || amplifier.text || '';
    if (ampText) {
      lines.push(`"${esc(truncate(ampText, 100))}"`);
    }
  }

  // ── Token section ──
  lines.push('');
  const sym = esc(token.symbol || '???');
  const chain = token.chain || 'unknown';
  const mcap = token.marketCap ? `$${formatNumber(token.marketCap)}` : 'N/A';
  const liq = token.liquidity ? `$${formatNumber(token.liquidity)}` : 'N/A';
  const vol = token.volume24h != null ? `$${formatNumber(token.volume24h)}` : 'N/A';

  lines.push(`💰 <b>$${sym}</b>`);
  lines.push(`├ Chain: ${capitalize(chain)}`);
  lines.push(`├ CA: <code>${token.address}</code>`);
  lines.push(`├ MCap: ${mcap}`);
  lines.push(`├ Liq: ${liq}`);
  lines.push(`├ Vol 24h: ${vol}`);

  // Token age from pairCreatedAt
  if (token.pairCreatedAt) {
    const ageMs = Date.now() - new Date(token.pairCreatedAt).getTime();
    lines.push(`├ 🆕 Age: ${formatDuration(ageMs)}`);
  }

  // ── Confidence ──
  lines.push('');
  lines.push(`📊 Confidence: <b>${scoring.score}/100</b> ${levelIcon} ${scoring.level}`);

  // ── Cross-reference Pattern A matches ──
  if (patternAMatches && patternAMatches.length > 0) {
    lines.push('');
    for (const pa of patternAMatches.slice(0, 2)) {
      const paChain = capitalize(pa.token?.chain || 'unknown');
      const paSym = pa.token?.symbol || '???';
      lines.push(`💡 Related: $${esc(paSym)} on ${paChain} also detected`);
    }
  }

  // ── Risk warning ──
  lines.push('');
  lines.push('🚨 <i>EXTREME RISK — Brand new token deployed after a viral tweet. Most narrative deploys go to zero within hours. This is NOT financial advice. DYOR.</i>');

  const text = lines.join('\n');

  // ── Inline buttons ──
  const buttons = [];

  const chainLinks = getChainLinks(chain, token.address);
  if (chainLinks) {
    buttons.push([
      { text: 'DexScreener', url: chainLinks.dexscreener },
      { text: 'GMGN', url: chainLinks.gmgn },
    ]);
  }

  // Pump.fun link for Solana tokens
  if (chain === 'solana') {
    buttons.push([
      { text: 'Pump.fun', url: `https://pump.fun/coin/${token.address}` },
      { text: 'Jupiter', url: `https://jup.ag/swap/SOL-${token.address}` },
    ]);
  } else if (chainLinks) {
    buttons.push([
      { text: chainLinks.explorerName, url: chainLinks.explorer },
      { text: chainLinks.dexName, url: chainLinks.dex },
    ]);
  }

  if (triggerTweetId) {
    const tweetUrl = `https://x.com/${encodeURIComponent(triggerAuthor)}/status/${triggerTweetId}`;
    buttons.push([{ text: '🔗 View Tweet', url: tweetUrl }]);
  }

  const opts = {
    parse_mode: 'HTML',
    reply_markup: { inline_keyboard: buttons },
  };

  return { text, opts };
}

/**
 * Format milliseconds into a human-readable duration string.
 */
function formatDuration(ms) {
  if (ms < 60000) return `${Math.floor(ms / 1000)}s`;
  if (ms < 3600000) return `${Math.floor(ms / 60000)}m`;
  if (ms < 86400000) {
    const h = Math.floor(ms / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  }
  return `${Math.floor(ms / 86400000)}d`;
}

module.exports = { formatNarrativePump, formatNarrativeWatch };
