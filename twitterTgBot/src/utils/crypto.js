const crypto = require('crypto');
const config = require('../config');

const ALGO = 'aes-256-cbc';

function getKeyAndIv() {
  const key = Buffer.from(config.AES_KEY, 'hex');
  // Use first 16 bytes of key as IV if separate IV not configured
  const iv = key.subarray(0, 16);
  return { key, iv };
}

function encrypt(text) {
  if (!text) return null;
  const { key, iv } = getKeyAndIv();
  const cipher = crypto.createCipheriv(ALGO, key, iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return encrypted;
}

function decrypt(encrypted) {
  if (!encrypted) return null;
  const { key, iv } = getKeyAndIv();
  const decipher = crypto.createDecipheriv(ALGO, key, iv);
  let decrypted = decipher.update(encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

module.exports = { encrypt, decrypt };
