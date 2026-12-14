/**
 * Structured JSON logger — outputs one JSON object per line.
 * NEVER logs sensitive data (API keys, tokens, cookies, passwords).
 */

const SENSITIVE_KEYS = [
  'x-api-key', 'x-admin-key', 'authorization', 'cookie',
  'auth_token', 'ct0', 'password', 'apiKey', 'token',
  'secret', 'encryption_key', 'encryption_iv',
  'seed_phrase', 'mnemonic',
];

function sanitize(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  const clean = { ...obj };
  for (const key of Object.keys(clean)) {
    const lower = key.toLowerCase();
    if (SENSITIVE_KEYS.some(s => lower.includes(s))) {
      clean[key] = '[REDACTED]';
    } else if (typeof clean[key] === 'object' && clean[key] !== null) {
      clean[key] = sanitize(clean[key]);
    }
  }
  return clean;
}

function _log(level, msg, data) {
  const entry = {
    ts: new Date().toISOString(),
    level,
    msg,
    pid: process.pid,
  };

  if (data) {
    Object.assign(entry, sanitize(data));
  }

  const line = JSON.stringify(entry);
  if (level === 'error') {
    process.stderr.write(line + '\n');
  } else {
    process.stdout.write(line + '\n');
  }
}

function info(msg, data) { _log('info', msg, data); }
function warn(msg, data) { _log('warn', msg, data); }
function error(msg, data) { _log('error', msg, data); }

module.exports = { info, warn, error, sanitize };
