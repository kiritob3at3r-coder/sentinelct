/**
 * Image OCR via system tesseract + sharp preprocessing.
 * Ported from API enrichmentService.js
 */

const { execFile } = require('child_process');
const { createHash } = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const sharp = require('sharp');
const { getRedis } = require('./redis');
const log = require('../utils/logger')('OCR');

const REDIS_PREFIX = 'tgbot:';
const OCR_CACHE_TTL = 600; // 10 minutes
const MAX_CONCURRENT_OCR = 3;
let _activeOcr = 0;

/**
 * OCR an image URL: download, preprocess with sharp, run Tesseract.
 * Returns extracted text string or null.
 */
async function ocrImage(imageUrl) {
  if (!imageUrl) return null;

  // Concurrency limit
  if (_activeOcr >= MAX_CONCURRENT_OCR) {
    log.warn('OCR concurrency limit reached, skipping', { active: _activeOcr });
    return null;
  }

  const redis = getRedis();
  const hash = createHash('sha256').update(imageUrl).digest('hex');
  const cacheKey = `${REDIS_PREFIX}ocr:${hash}`;

  try {
    // Check cache
    if (redis) {
      const cached = await redis.get(cacheKey);
      if (cached !== null) return cached || null; // empty string = "no text found"
    }

    _activeOcr++;

    // Download image
    const controller = new AbortController();
    const dlTimeout = setTimeout(() => controller.abort(), 4000);

    const res = await fetch(imageUrl, { signal: controller.signal });
    clearTimeout(dlTimeout);

    if (!res.ok) return null;

    const buffer = Buffer.from(await res.arrayBuffer());

    // Preprocess with sharp: grayscale, normalize, resize
    const processed = await sharp(buffer)
      .grayscale()
      .normalize()
      .resize({ width: 1500, withoutEnlargement: true })
      .png()
      .toBuffer();

    // Write to tmp (async)
    const tmpFile = path.join('/tmp', `ocr_${hash}.png`);
    await fs.writeFile(tmpFile, processed);

    // Run Tesseract
    const ocrText = await new Promise((resolve, reject) => {
      execFile('/usr/bin/tesseract', [tmpFile, 'stdout'], { timeout: 4000 }, (err, stdout) => {
        fs.unlink(tmpFile).catch(() => {});
        if (err) return reject(err);
        resolve(stdout.trim());
      });
    });

    // Cache result (empty results cached too to prevent re-processing)
    if (redis) {
      await redis.set(cacheKey, ocrText || '', 'EX', OCR_CACHE_TTL);
    }

    return ocrText || null;
  } catch (err) {
    if (err.name !== 'AbortError') {
      log.error('OCR failed', { imageUrl, error: err.message });
    }
    return null;
  } finally {
    _activeOcr = Math.max(0, _activeOcr - 1);
  }
}

module.exports = { ocrImage };
