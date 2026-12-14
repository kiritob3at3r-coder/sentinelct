const UsageLog = require('../db/models/UsageLog');

/**
 * Logs error responses (4xx/5xx) to UsageLog for the admin logs page.
 * Runs first in the v1Chain so it captures auth, rate limit, and credit errors
 * that never reach usageTracker.
 *
 * Only logs errors — successful requests are logged by usageTracker to avoid duplicates.
 */
function errorLogger(req, res, next) {
  const startTime = Date.now();
  const originalJson = res.json.bind(res);

  res.json = function (body) {
    // Capture error code from response body before sending
    if (res.statusCode >= 400 && body?.error?.code) {
      res._errorCode = body.error.code;
    }
    return originalJson(body);
  };

  res.on('finish', () => {
    if (res.statusCode < 400) return; // success — handled by usageTracker

    UsageLog.create({
      apiKeyId: req.apiKey?._id || null,
      endpoint: req.originalUrl,
      method: req.method,
      params: req.query,
      creditsCharged: 0,
      resultCount: 0,
      responseTime: Date.now() - startTime,
      statusCode: res.statusCode,
      errorCode: res._errorCode || null,
      ip: req.ip || req.headers['x-real-ip'],
      userAgent: req.headers['user-agent'],
    }).catch(() => {});
  });

  next();
}

module.exports = { errorLogger };
