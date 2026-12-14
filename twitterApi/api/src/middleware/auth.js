const crypto = require('crypto');
const ApiKey = require('../db/models/ApiKey');
const User = require('../db/models/User');
const config = require('../config');
const { hashApiKey } = require('../utils/helpers');
const log = require('../utils/logger');

function timingSafeCompare(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  if (a.length !== b.length) {
    // Still do a compare to avoid timing leak on length difference
    crypto.timingSafeEqual(Buffer.from(a), Buffer.from(a));
    return false;
  }
  return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

/**
 * API key validation middleware.
 * Looks up by SHA-256 hash first, falls back to plaintext for migration.
 * Never logs full API keys.
 */
async function apiKeyAuth(req, res, next) {
  const apiKey = req.headers['x-api-key'];

  if (!apiKey) {
    return res.status(401).json({
      status: 'error',
      error: { code: 'MISSING_API_KEY', message: 'X-API-Key header is required' },
    });
  }

  try {
    const keyHash = hashApiKey(apiKey);
    let keyDoc = null;
    let isUserKey = false;

    // 1. Check api_keys collection (hash first, then plaintext fallback)
    keyDoc = await ApiKey.findOne({ keyHash }) || await ApiKey.findOne({ key: apiKey });

    // 2. Check users collection if not found in api_keys
    if (!keyDoc) {
      const userDoc = await User.findOne({ apiKeyHash: keyHash })
        || await User.findOne({ apiKey: apiKey });

      if (userDoc && userDoc.isActive && !userDoc.isSuspended) {
        // Enforce email verification for API access (admins exempt)
        if (!userDoc.emailVerified && !userDoc.isAdmin) {
          return res.status(403).json({
            status: 'error',
            error: {
              code: 'EMAIL_NOT_VERIFIED',
              message: 'Email verification required. Check your inbox or call POST /auth/send-verification to resend.',
            },
          });
        }

        keyDoc = {
          _id: userDoc._id,
          key: userDoc.apiKey,
          name: userDoc.name,
          ownerEmail: userDoc.email,
          plan: userDoc.plan || 'free',
          credits: userDoc.credits,
          totalSpent: userDoc.tierSpentOverride || userDoc.totalSpent || 0,
          rateLimitOverride: userDoc.rateLimitOverride || null,
          isActive: userDoc.isActive,
          isSuspended: false,
          allowedIPs: [],
          allowedDomains: [],
          monitorLimit: config.PLAN_MONITOR_LIMITS[userDoc.plan] || 5,
          monitoredCount: 0,
        };
        isUserKey = true;
      }
    }

    if (!keyDoc) {
      return res.status(401).json({
        status: 'error',
        error: { code: 'INVALID_API_KEY', message: 'Invalid API key' },
      });
    }

    if (!keyDoc.isActive || keyDoc.isSuspended) {
      return res.status(403).json({
        status: 'error',
        error: {
          code: 'KEY_SUSPENDED',
          message: keyDoc.suspendedReason || 'API key is suspended',
        },
      });
    }

    // IP whitelist check
    if (keyDoc.allowedIPs && keyDoc.allowedIPs.length > 0) {
      const clientIP = req.ip || req.headers['x-real-ip'];
      if (!keyDoc.allowedIPs.includes(clientIP)) {
        return res.status(403).json({
          status: 'error',
          error: { code: 'IP_NOT_ALLOWED', message: 'Your IP is not whitelisted for this API key' },
        });
      }
    }

    // Attach key info to request
    req.apiKey = keyDoc;
    req.apiKeyId = keyDoc._id;
    req.isUserKey = isUserKey;

    // Update last used (non-blocking)
    if (isUserKey) {
      User.updateOne({ _id: keyDoc._id }, { $set: { lastUsedAt: new Date() } }).catch(() => {});
    } else {
      ApiKey.updateOne({ _id: keyDoc._id }, {
        $set: { lastUsedAt: new Date() },
        $inc: { totalRequests: 1 },
      }).catch(() => {});
    }

    next();
  } catch (err) {
    log.error('[Auth] Error', { message: err.message });
    return res.status(500).json({
      status: 'error',
      error: { code: 'INTERNAL_ERROR', message: 'Authentication service error' },
    });
  }
}

/**
 * Admin API key validation.
 */
function adminAuth(req, res, next) {
  const apiKey = req.headers['x-api-key'];

  if (!apiKey || !timingSafeCompare(apiKey, config.ADMIN_API_KEY)) {
    return res.status(403).json({
      status: 'error',
      error: { code: 'ADMIN_REQUIRED', message: 'Valid admin key required' },
    });
  }

  next();
}

/**
 * JWT-based admin auth for dashboard.
 * Verifies Bearer token, then checks user.isAdmin === true.
 */
async function jwtAdminAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({
      status: 'error',
      error: { code: 'UNAUTHORIZED', message: 'Authentication required' },
    });
  }
  try {
    const jwt = require('jsonwebtoken');
    const decoded = jwt.verify(header.split(' ')[1], require('../config').JWT_SECRET);
    const user = await User.findById(decoded.id);
    if (!user) {
      return res.status(401).json({
        status: 'error',
        error: { code: 'UNAUTHORIZED', message: 'User not found' },
      });
    }
    if (!user.isAdmin) {
      return res.status(403).json({
        status: 'error',
        error: { code: 'FORBIDDEN', message: 'Admin access required' },
      });
    }
    req.userId = decoded.id;
    req.adminUser = user;
    next();
  } catch {
    return res.status(401).json({
      status: 'error',
      error: { code: 'UNAUTHORIZED', message: 'Invalid or expired token' },
    });
  }
}

module.exports = { apiKeyAuth, adminAuth, jwtAdminAuth };
