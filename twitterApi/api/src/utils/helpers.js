const crypto = require('crypto');
const config = require('../config');

/**
 * Generate a new API key in the format sk_live_XXXXXXXX...
 */
function generateApiKey() {
  const random = crypto.randomBytes(32).toString('hex');
  return `sk_live_${random}`;
}

/**
 * SHA-256 hash an API key for secure storage/lookup.
 */
function hashApiKey(key) {
  return crypto.createHash('sha256').update(key).digest('hex');
}

/**
 * AES-256-CBC encrypt an API key with a random IV per call.
 * Output format: "iv_hex:ciphertext_hex"
 */
function encryptApiKey(key) {
  if (!config.ENCRYPTION_KEY) return null;
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(
    'aes-256-cbc',
    Buffer.from(config.ENCRYPTION_KEY, 'hex'),
    iv
  );
  let encrypted = cipher.update(key, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return iv.toString('hex') + ':' + encrypted;
}

/**
 * AES-256-CBC decrypt an API key.
 * Supports both new format "iv_hex:ciphertext_hex" and legacy static-IV format.
 */
function decryptApiKey(encrypted) {
  if (!config.ENCRYPTION_KEY || !encrypted) return null;
  try {
    if (encrypted.includes(':')) {
      // New format: iv:ciphertext
      const [ivHex, ciphertext] = encrypted.split(':');
      const decipher = crypto.createDecipheriv(
        'aes-256-cbc',
        Buffer.from(config.ENCRYPTION_KEY, 'hex'),
        Buffer.from(ivHex, 'hex')
      );
      let decrypted = decipher.update(ciphertext, 'hex', 'utf8');
      decrypted += decipher.final('utf8');
      return decrypted;
    }
    // Legacy format: static IV from config
    if (!config.ENCRYPTION_IV) return null;
    const decipher = crypto.createDecipheriv(
      'aes-256-cbc',
      Buffer.from(config.ENCRYPTION_KEY, 'hex'),
      Buffer.from(config.ENCRYPTION_IV, 'hex')
    );
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  } catch {
    return null;
  }
}

/**
 * Mask an API key for logs/display: sk_live_9439...d056
 */
function maskApiKey(key) {
  if (!key || key.length < 20) return '***';
  return key.slice(0, 14) + '...' + key.slice(-4);
}

/**
 * Parse a comma-separated string into an array.
 */
function parseCSV(str) {
  if (!str) return [];
  return str.split(',').map(s => s.trim()).filter(Boolean);
}

/**
 * Validate that a value looks like a Twitter user ID (numeric string).
 */
function isValidUserId(id) {
  return /^\d+$/.test(id);
}

/**
 * Validate that a value looks like a Twitter tweet ID (numeric string).
 */
function isValidTweetId(id) {
  return /^\d+$/.test(id);
}

/**
 * Truncate paginated results to the requested limit.
 * Handles common result shapes: { tweets: [...], cursor }, { users: [...], cursor }, or [...]
 * Returns the truncated data object.
 */
function truncateResults(data, limit) {
  if (!data || !limit || limit <= 0) return data;

  if (data.tweets && Array.isArray(data.tweets)) {
    if (data.tweets.length > limit) {
      data.tweets = data.tweets.slice(0, limit);
    }
    return data;
  }

  if (data.users && Array.isArray(data.users)) {
    if (data.users.length > limit) {
      data.users = data.users.slice(0, limit);
    }
    return data;
  }

  if (data.trends && Array.isArray(data.trends)) {
    if (data.trends.length > limit) {
      data.trends = data.trends.slice(0, limit);
    }
    return data;
  }

  if (Array.isArray(data)) {
    if (data.length > limit) {
      return data.slice(0, limit);
    }
    return data;
  }

  return data;
}

module.exports = {
  generateApiKey,
  hashApiKey,
  encryptApiKey,
  decryptApiKey,
  maskApiKey,
  parseCSV,
  isValidUserId,
  isValidTweetId,
  truncateResults,
};
