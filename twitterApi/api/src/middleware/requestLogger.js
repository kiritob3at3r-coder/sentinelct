const log = require('../utils/logger');

/**
 * Structured request logger — logs every request with timing, key ID, credits.
 * Never logs full API keys, tokens, or cookies.
 */
function requestLogger(req, res, next) {
  const start = Date.now();

  res.on('finish', () => {
    const duration = Date.now() - start;
    const keyId = req.apiKey?._id?.toString();

    // Skip health checks and docs from logging
    if (req.path === '/health' || req.path.startsWith('/docs')) return;

    log.info('request', {
      method: req.method,
      path: req.originalUrl?.split('?')[0],
      status: res.statusCode,
      duration,
      ip: req.ip || req.headers['x-real-ip'],
      keyId: keyId ? keyId.slice(0, 8) : undefined,
      plan: req.apiKey?.plan,
      userAgent: req.headers['user-agent']?.slice(0, 100),
    });
  });

  next();
}

module.exports = { requestLogger };
