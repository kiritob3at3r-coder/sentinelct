/**
 * Standardized API error/success responses.
 * All errors follow: { status: "error", error: { code, message } }
 * All successes follow: { status: "success", data, meta }
 *
 * Error codes:
 *   MISSING_API_KEY    - No X-API-Key header
 *   INVALID_API_KEY    - Key not found or invalid
 *   KEY_SUSPENDED      - Key suspended (abuse or admin action)
 *   RATE_LIMIT_EXCEEDED - Per-key rate limit hit
 *   IP_RATE_LIMIT      - Per-IP rate limit hit
 *   IP_BLOCKED         - IP blocked (brute-force/abuse)
 *   CREDITS_DEPLETED   - No credits remaining
 *   INVALID_PARAMS     - Bad input / NoSQL injection / validation failure
 *   NOT_FOUND          - Route or resource not found
 *   INTERNAL_ERROR     - Unexpected server error
 */

function errorResponse(res, statusCode, code, message, extra = {}) {
  res._errorCode = code;
  return res.status(statusCode).json({
    status: 'error',
    error: { code, message, ...extra },
  });
}

function successResponse(res, data, meta = {}) {
  return res.json({
    status: 'success',
    data,
    meta,
  });
}

function notFound(res, what = 'Resource') {
  return errorResponse(res, 404, 'NOT_FOUND', `${what} not found`);
}

function badRequest(res, message) {
  return errorResponse(res, 400, 'INVALID_PARAMS', message);
}

function serverError(res, message = 'An internal error occurred') {
  return errorResponse(res, 500, 'INTERNAL_ERROR', message);
}

function unauthorized(res, message = 'Authentication required') {
  return errorResponse(res, 401, 'MISSING_API_KEY', message);
}

function forbidden(res, code = 'KEY_SUSPENDED', message = 'Access denied') {
  return errorResponse(res, 403, code, message);
}

function tooManyRequests(res, retryAfter, message = 'Rate limit exceeded') {
  return errorResponse(res, 429, 'RATE_LIMIT_EXCEEDED', message, { retryAfter });
}

function creditsDepleted(res) {
  return errorResponse(res, 402, 'CREDITS_DEPLETED', 'Credit balance depleted. Purchase more credits to continue.');
}

function serviceBusy(res, message = 'Service is busy. Please retry shortly.') {
  res.set('Retry-After', '2');
  return errorResponse(res, 429, 'SERVICE_BUSY', message, { retryAfter: 2 });
}

module.exports = {
  errorResponse,
  successResponse,
  notFound,
  badRequest,
  serverError,
  unauthorized,
  forbidden,
  tooManyRequests,
  creditsDepleted,
  serviceBusy,
};
