const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const PageView = require('../db/models/PageView');
const { classifySource, parseUserAgent, isBot } = require('../utils/analytics');

// In-memory rate limit: 30 req/min per IP
const rateBuckets = new Map();
const RATE_LIMIT = 30;
const RATE_WINDOW = 60 * 1000;

// Cleanup stale buckets every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of rateBuckets) {
    if (now - bucket.start > RATE_WINDOW * 2) rateBuckets.delete(key);
  }
}, 5 * 60 * 1000);

function checkRateLimit(ip) {
  const now = Date.now();
  let bucket = rateBuckets.get(ip);
  if (!bucket || now - bucket.start > RATE_WINDOW) {
    bucket = { count: 0, start: now };
    rateBuckets.set(ip, bucket);
  }
  bucket.count++;
  return bucket.count <= RATE_LIMIT;
}

// POST /api/track — public, no auth, 2kb limit
router.post('/', express.json({ limit: '2kb' }), (req, res) => {
  // Always respond 204 immediately
  res.status(204).end();

  const ip = req.ip || req.headers['x-forwarded-for'] || req.connection.remoteAddress || '';
  const ua = req.headers['user-agent'] || '';

  // Rate limit check
  if (!checkRateLimit(ip)) return;

  // Bot filter
  if (isBot(ua)) return;

  const { path, referrer, sessionId, utmParams } = req.body || {};
  if (!path || typeof path !== 'string') return;

  // Skip admin panel pages
  if (path.startsWith('/admin-panel')) return;

  // Generate anonymous visitor ID
  const visitorId = crypto
    .createHash('sha256')
    .update(ip + ua)
    .digest('hex')
    .substring(0, 16);

  const sourceInfo = classifySource(referrer, utmParams || {});
  const uaInfo = parseUserAgent(ua);

  // Check if new visitor (fire-and-forget)
  PageView.exists({ visitorId })
    .then((exists) => {
      const doc = new PageView({
        path: path.substring(0, 500),
        referrer: (referrer || '').substring(0, 1000),
        source: sourceInfo.source,
        medium: sourceInfo.medium,
        campaign: sourceInfo.campaign,
        domain: sourceInfo.domain,
        device: uaInfo.device,
        browser: uaInfo.browser,
        os: uaInfo.os,
        visitorId,
        sessionId: (sessionId || '').substring(0, 36),
        isNewVisitor: !exists,
        timestamp: new Date(),
      });
      return doc.save();
    })
    .catch(() => {}); // fire-and-forget
});

module.exports = router;
