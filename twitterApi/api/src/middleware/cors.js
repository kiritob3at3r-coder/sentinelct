const cors = require('cors');

const ALLOWED_ORIGINS = [
  'https://sentinel-ct.fun',
  'https://www.sentinel-ct.fun',
  'http://localhost:3000',    // local dev
  'http://localhost:3100',    // local dev alt
];

const sharedOptions = {
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'X-API-Key', 'Authorization'],
  exposedHeaders: [
    'X-RateLimit-Limit',
    'X-RateLimit-Remaining',
    'X-RateLimit-Reset',
    'X-Credits-Used',
    'X-Credits-Remaining',
  ],
  maxAge: 86400,
};

// Paths that should be restricted to sentinel-ct.fun
const RESTRICTED_PREFIXES = ['/auth/', '/admin/'];

/**
 * Single CORS middleware with path-based origin policy:
 * - /auth/* and /admin/*: only sentinel-ct.fun origins (dashboard)
 * - Everything else (/v1/*, /docs, /health, etc.): any origin (API customers)
 */
const corsMiddleware = cors({
  ...sharedOptions,
  credentials: true,
  origin: (origin, callback) => {
    // No origin = server-to-server, curl — always allow
    if (!origin) return callback(null, true);
    // Open for all origins by default
    callback(null, true);
  },
});

/**
 * Wrapper that applies restricted or open CORS based on request path.
 */
function pathBasedCors(req, res, next) {
  const isRestricted = RESTRICTED_PREFIXES.some(p => req.path.startsWith(p));
  if (isRestricted) {
    const origin = req.headers.origin;
    if (origin && !ALLOWED_ORIGINS.includes(origin)) {
      // Don't set CORS headers — browser blocks the response
      return cors({
        ...sharedOptions,
        credentials: true,
        origin: false,
      })(req, res, next);
    }
    // Allowed origin for restricted path
    return cors({
      ...sharedOptions,
      credentials: true,
      origin: true,
    })(req, res, next);
  }
  // Open CORS for API routes
  return corsMiddleware(req, res, next);
}

module.exports = pathBasedCors;
