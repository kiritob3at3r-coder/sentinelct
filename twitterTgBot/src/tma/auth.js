/**
 * Telegram Mini App initData validation.
 * Validates the HMAC signature from Telegram WebApp initData.
 */
const crypto = require('crypto');
const config = require('../config');

/**
 * Validate Telegram WebApp initData.
 * @param {string} initData - The raw initData string from Telegram WebApp
 * @returns {{ valid: boolean, user?: object }} Validation result with parsed user
 */
function validateInitData(initData) {
  try {
    const data = new URLSearchParams(initData);
    const hash = data.get('hash');
    if (!hash) return { valid: false };

    data.delete('hash');

    const dataCheckString = [...data.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, value]) => `${key}=${value}`)
      .join('\n');

    const secretKey = crypto.createHmac('sha256', 'WebAppData')
      .update(config.TG_BOT_TOKEN).digest();
    const expectedHash = crypto.createHmac('sha256', secretKey)
      .update(dataCheckString).digest('hex');

    if (hash !== expectedHash) return { valid: false };

    // Parse user data
    const userStr = data.get('user');
    const user = userStr ? JSON.parse(userStr) : null;

    return { valid: true, user };
  } catch {
    return { valid: false };
  }
}

/**
 * Express middleware — validates initData from Authorization header.
 */
function tmaAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('tma ')) {
    return res.status(401).json({ error: 'Missing authorization' });
  }

  const initData = authHeader.slice(4);
  const result = validateInitData(initData);

  if (!result.valid || !result.user) {
    return res.status(401).json({ error: 'Invalid initData' });
  }

  req.tgUser = result.user;
  next();
}

module.exports = { validateInitData, tmaAuth };
