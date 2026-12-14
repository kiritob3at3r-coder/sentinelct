/**
 * Parse a Twitter username from various input formats.
 * Accepts: "username", "@username", "https://x.com/username", "https://twitter.com/username"
 * Returns lowercase username or null if invalid.
 */
function parseUsername(input) {
  if (!input || typeof input !== 'string') return null;
  input = input.trim();

  // URL format
  const urlMatch = input.match(/(?:https?:\/\/)?(?:www\.)?(?:twitter\.com|x\.com)\/(@?[\w]+)/i);
  if (urlMatch) {
    return urlMatch[1].replace(/^@/, '').toLowerCase();
  }

  // Plain username (with or without @)
  const plain = input.replace(/^@/, '');
  if (/^[\w]{1,15}$/.test(plain)) {
    return plain.toLowerCase();
  }

  return null;
}

/**
 * Parse multiple usernames from text (comma, space, or newline separated).
 */
function parseUsernames(text) {
  if (!text) return [];
  const parts = text.split(/[\n,]+/).map(s => s.trim()).filter(Boolean);
  const usernames = [];
  for (const part of parts) {
    const u = parseUsername(part);
    if (u) usernames.push(u);
  }
  return [...new Set(usernames)];
}

/**
 * Escape Telegram MarkdownV2 special characters.
 */
function escapeMarkdown(text) {
  if (!text) return '';
  return text.replace(/[_*[\]()~`>#+\-=|{}.!\\]/g, '\\$&');
}

/**
 * Format a number with K/M suffix.
 */
function formatNumber(n) {
  if (n === null || n === undefined) return '0';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

module.exports = { parseUsername, parseUsernames, escapeMarkdown, formatNumber };
