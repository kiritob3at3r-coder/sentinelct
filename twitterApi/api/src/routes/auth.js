const express = require('express');
const jwt = require('jsonwebtoken');
const router = express.Router();
const User = require('../db/models/User');
const { generateApiKey, hashApiKey, encryptApiKey } = require('../utils/helpers');
const { successResponse, badRequest, errorResponse, serverError } = require('../utils/errors');
const { sendWelcomeEmail, sendPasswordResetEmail, sendVerificationEmail } = require('../utils/email');
const config = require('../config');

async function verifyCaptcha(token) {
  if (!config.RECAPTCHA_SECRET_KEY) return true; // skip if not configured
  if (!token) return false;
  try {
    const res = await fetch('https://www.google.com/recaptcha/api/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `secret=${encodeURIComponent(config.RECAPTCHA_SECRET_KEY)}&response=${encodeURIComponent(token)}`,
    });
    const data = await res.json();
    // v3 returns success + score (0.0-1.0). Reject bots with score < 0.3
    if (!data.success) return false;
    if (typeof data.score === 'number' && data.score < 0.3) return false;
    return true;
  } catch {
    return false;
  }
}

const crypto = require('crypto');

function signAccessToken(userId) {
  return jwt.sign({ id: userId, type: 'access' }, config.JWT_SECRET, { expiresIn: '24h' });
}

function generateRefreshToken() {
  return crypto.randomBytes(40).toString('hex');
}

function hashRefreshToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

async function jwtAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return errorResponse(res, 401, 'UNAUTHORIZED', 'Authentication required');
  }
  try {
    const decoded = jwt.verify(header.split(' ')[1], config.JWT_SECRET);
    // Reject refresh tokens used as access tokens
    if (decoded.type && decoded.type !== 'access') {
      return errorResponse(res, 401, 'UNAUTHORIZED', 'Invalid or expired token');
    }
    // Verify user still exists and is active
    const user = await User.findById(decoded.id).select('isActive isSuspended passwordChangedAt').lean();
    if (!user || user.isActive === false || user.isSuspended === true) {
      return errorResponse(res, 401, 'UNAUTHORIZED', 'Invalid or expired token');
    }
    // Invalidate tokens issued before a password change
    if (user.passwordChangedAt) {
      const tokenIssuedAt = new Date(decoded.iat * 1000);
      if (user.passwordChangedAt > tokenIssuedAt) {
        return errorResponse(res, 401, 'UNAUTHORIZED', 'Invalid or expired token');
      }
    }
    req.userId = decoded.id;
    next();
  } catch {
    return errorResponse(res, 401, 'UNAUTHORIZED', 'Invalid or expired token');
  }
}

// POST /auth/register
router.post('/register', async (req, res) => {
  const { name, email, password, captchaToken } = req.body;
  if (!name || !email || !password) return badRequest(res, 'Name, email, and password are required');
  if (password.length < 8) return badRequest(res, 'Password must be at least 8 characters');

  if (config.RECAPTCHA_SECRET_KEY) {
    const captchaValid = await verifyCaptcha(captchaToken);
    if (!captchaValid) return badRequest(res, 'reCAPTCHA verification failed. Please try again.');
  }

  try {
    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) return errorResponse(res, 409, 'EMAIL_EXISTS', 'An account with this email already exists');

    const apiKey = generateApiKey();
    const apiKeyHash = hashApiKey(apiKey);
    const apiKeyEncrypted = encryptApiKey(apiKey);
    const user = await User.create({ name, email, password, apiKey, apiKeyHash, apiKeyEncrypted });
    const token = signAccessToken(user._id);
    const refreshToken = generateRefreshToken();
    user.refreshTokenHash = hashRefreshToken(refreshToken);
    await user.save();

    // Send welcome email (fire-and-forget)
    sendWelcomeEmail({ name, email }).catch(() => {});

    // Send verification email (fire-and-forget)
    const verifyToken = jwt.sign({ id: user._id, purpose: 'verify' }, config.JWT_SECRET, { expiresIn: '24h' });
    sendVerificationEmail({ name, email }, verifyToken).catch(() => {});

    return successResponse(res, { token, refreshToken, user: user.toSafeObject() });
  } catch (err) {
    return serverError(res);
  }
});

// Progressive lockout schedule: { attempts threshold: lockout seconds }
const LOCKOUT_SCHEDULE = [
  { attempts: 50, lockout: 86400 },  // 24h
  { attempts: 30, lockout: 43200 },  // 12h
  { attempts: 20, lockout: 3600 },   // 1h
  { attempts: 15, lockout: 60 },     // 1min
  { attempts: 10, lockout: 30 },     // 30s
  { attempts: 5,  lockout: 10 },     // 10s
];

async function checkLoginBruteForce(redis, email) {
  if (!redis) return { blocked: false };
  const key = `twapi:login_fail:${email.toLowerCase()}`;
  try {
    const count = parseInt(await redis.get(key) || '0', 10);
    for (const tier of LOCKOUT_SCHEDULE) {
      if (count >= tier.attempts) {
        const ttl = await redis.ttl(key);
        return { blocked: true, retryAfter: Math.max(ttl, 1), attempts: count };
      }
    }
    return { blocked: false, attempts: count };
  } catch {
    return { blocked: false };
  }
}

async function recordLoginFailure(redis, email) {
  if (!redis) return;
  const key = `twapi:login_fail:${email.toLowerCase()}`;
  try {
    const count = await redis.incr(key);
    // Set expiry based on how many failures (use highest matching lockout)
    let expiry = 300; // default 5 min window
    for (const tier of LOCKOUT_SCHEDULE) {
      if (count >= tier.attempts) {
        expiry = tier.lockout;
        break;
      }
    }
    await redis.expire(key, expiry);
  } catch { /* ignore */ }
}

async function clearLoginFailures(redis, email) {
  if (!redis) return;
  try {
    await redis.del(`twapi:login_fail:${email.toLowerCase()}`);
  } catch { /* ignore */ }
}

// POST /auth/login
router.post('/login', async (req, res) => {
  const { email, password, captchaToken } = req.body;
  if (!email || !password) return badRequest(res, 'Email and password are required');

  const redis = req.app.locals.redis;

  // Check brute force lockout
  const bruteCheck = await checkLoginBruteForce(redis, email);
  if (bruteCheck.blocked) {
    res.set('Retry-After', String(bruteCheck.retryAfter));
    return errorResponse(res, 429, 'TOO_MANY_ATTEMPTS',
      `Too many failed login attempts. Try again in ${bruteCheck.retryAfter} seconds.`);
  }

  if (config.RECAPTCHA_SECRET_KEY) {
    const captchaValid = await verifyCaptcha(captchaToken);
    if (!captchaValid) return badRequest(res, 'reCAPTCHA verification failed. Please try again.');
  }

  try {
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      await recordLoginFailure(redis, email);
      return errorResponse(res, 401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    // Check account status before password comparison to avoid leaking info
    if (!user.isActive || user.isSuspended) {
      await recordLoginFailure(redis, email);
      return errorResponse(res, 401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    const valid = await user.comparePassword(password);
    if (!valid) {
      await recordLoginFailure(redis, email);
      return errorResponse(res, 401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    // Success — clear failure counter
    await clearLoginFailures(redis, email);

    const token = signAccessToken(user._id);
    const refreshToken = generateRefreshToken();
    user.refreshTokenHash = hashRefreshToken(refreshToken);
    await user.save();

    return successResponse(res, { token, refreshToken, user: user.toSafeObject() });
  } catch (err) {
    return serverError(res);
  }
});

// GET /auth/me
router.get('/me', jwtAuth, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) return errorResponse(res, 401, 'UNAUTHORIZED', 'User not found');
    return successResponse(res, { user: user.toSafeObject() });
  } catch (err) {
    return serverError(res);
  }
});

// PUT /auth/update-profile
router.put('/update-profile', jwtAuth, async (req, res) => {
  try {
    const { name } = req.body;
    const user = await User.findById(req.userId);
    if (!user) return errorResponse(res, 401, 'UNAUTHORIZED', 'User not found');

    if (name !== undefined) user.name = name;
    await user.save();

    return successResponse(res, { user: user.toSafeObject() });
  } catch (err) {
    return serverError(res);
  }
});

// PUT /auth/change-password
router.put('/change-password', jwtAuth, async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) return badRequest(res, 'Current and new password are required');
  if (newPassword.length < 8) return badRequest(res, 'New password must be at least 8 characters');

  try {
    const user = await User.findById(req.userId);
    if (!user) return errorResponse(res, 401, 'UNAUTHORIZED', 'User not found');

    const valid = await user.comparePassword(currentPassword);
    if (!valid) return errorResponse(res, 401, 'INVALID_CREDENTIALS', 'Current password is incorrect');

    user.password = newPassword;
    user.refreshTokenHash = null; // Revoke refresh token on password change
    await user.save();

    return successResponse(res, { message: 'Password updated' });
  } catch (err) {
    return serverError(res);
  }
});

// POST /auth/refresh-token — exchange refresh token for new access + refresh tokens
router.post('/refresh-token', async (req, res) => {
  const { refreshToken } = req.body;
  if (!refreshToken) return badRequest(res, 'Refresh token is required');

  try {
    const tokenHash = hashRefreshToken(refreshToken);
    const user = await User.findOne({ refreshTokenHash: tokenHash });
    if (!user || !user.isActive || user.isSuspended) {
      return errorResponse(res, 401, 'INVALID_TOKEN', 'Invalid or expired refresh token');
    }

    // Issue new access + refresh tokens (rotate refresh token)
    const newAccessToken = signAccessToken(user._id);
    const newRefreshToken = generateRefreshToken();
    user.refreshTokenHash = hashRefreshToken(newRefreshToken);
    await user.save();

    return successResponse(res, { token: newAccessToken, refreshToken: newRefreshToken });
  } catch (err) {
    return serverError(res);
  }
});

// POST /auth/regenerate-key
router.post('/regenerate-key', jwtAuth, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) return errorResponse(res, 401, 'UNAUTHORIZED', 'User not found');

    const newKey = generateApiKey();
    user.apiKey = newKey;
    user.apiKeyHash = hashApiKey(newKey);
    user.apiKeyEncrypted = encryptApiKey(newKey);
    await user.save();

    return successResponse(res, { apiKey: newKey });
  } catch (err) {
    return serverError(res);
  }
});

// POST /auth/forgot-password
router.post('/forgot-password', async (req, res) => {
  const { email } = req.body;
  if (!email) return badRequest(res, 'Email is required');

  try {
    const user = await User.findOne({ email: email.toLowerCase() });
    // Always return success to prevent email enumeration
    if (!user) return successResponse(res, { message: 'If an account exists, a reset link has been sent' });

    const resetToken = jwt.sign({ id: user._id, purpose: 'reset' }, config.JWT_SECRET, { expiresIn: '1h' });
    sendPasswordResetEmail({ name: user.name, email: user.email }, resetToken).catch(() => {});

    return successResponse(res, { message: 'If an account exists, a reset link has been sent' });
  } catch (err) {
    return serverError(res);
  }
});

// POST /auth/reset-password
router.post('/reset-password', async (req, res) => {
  const { token, newPassword } = req.body;
  if (!token || !newPassword) return badRequest(res, 'Token and new password are required');
  if (newPassword.length < 8) return badRequest(res, 'Password must be at least 8 characters');

  try {
    const decoded = jwt.verify(token, config.JWT_SECRET);
    if (decoded.purpose !== 'reset') return badRequest(res, 'Invalid reset token');

    const user = await User.findById(decoded.id);
    if (!user) return badRequest(res, 'Invalid reset token');

    // Single-use check: if password was changed after token was issued, reject
    if (user.passwordChangedAt) {
      const tokenIssuedAt = new Date(decoded.iat * 1000);
      if (user.passwordChangedAt > tokenIssuedAt) {
        return badRequest(res, 'This reset link has already been used');
      }
    }

    user.password = newPassword;
    user.refreshTokenHash = null; // Revoke refresh token on password reset
    await user.save();

    return successResponse(res, { message: 'Password updated successfully' });
  } catch (err) {
    if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
      return badRequest(res, 'Invalid or expired reset token');
    }
    return serverError(res);
  }
});

// GET /auth/verify — verify email
router.get('/verify', async (req, res) => {
  const { token } = req.query;
  if (!token) return badRequest(res, 'Verification token is required');

  try {
    const decoded = jwt.verify(token, config.JWT_SECRET);
    if (decoded.purpose !== 'verify') return badRequest(res, 'Invalid verification token');

    await User.updateOne({ _id: decoded.id }, { $set: { emailVerified: true } });
    return successResponse(res, { message: 'Email verified successfully' });
  } catch (err) {
    if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
      return badRequest(res, 'Invalid or expired verification token');
    }
    return serverError(res);
  }
});

// POST /auth/send-verification — resend verification email
router.post('/send-verification', jwtAuth, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) return errorResponse(res, 401, 'UNAUTHORIZED', 'User not found');

    const verifyToken = jwt.sign({ id: user._id, purpose: 'verify' }, config.JWT_SECRET, { expiresIn: '24h' });
    sendVerificationEmail({ name: user.name, email: user.email }, verifyToken).catch(() => {});

    return successResponse(res, { message: 'Verification email sent' });
  } catch (err) {
    return serverError(res);
  }
});

// GET /auth/dashboard-stats — real usage data for the logged-in user
router.get('/dashboard-stats', jwtAuth, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) return errorResponse(res, 401, 'UNAUTHORIZED', 'User not found');

    const UsageLog = require('../db/models/UsageLog');

    // Find the user's apiKeyId in both collections
    const apiKeyIds = [user._id];
    const ApiKey = require('../db/models/ApiKey');
    const legacyKey = await ApiKey.findOne({ key: user.apiKey });
    if (legacyKey) apiKeyIds.push(legacyKey._id);

    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    // Requests today
    const requestsToday = await UsageLog.countDocuments({
      apiKeyId: { $in: apiKeyIds },
      createdAt: { $gte: todayStart },
    });

    // Credits used today
    const creditsToday = await UsageLog.aggregate([
      { $match: { apiKeyId: { $in: apiKeyIds }, createdAt: { $gte: todayStart } } },
      { $group: { _id: null, total: { $sum: '$creditsCharged' } } },
    ]);

    // Last 7 days chart data (requests per day)
    const dailyStats = await UsageLog.aggregate([
      { $match: { apiKeyId: { $in: apiKeyIds }, createdAt: { $gte: sevenDaysAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          requests: { $sum: 1 },
          credits: { $sum: '$creditsCharged' },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    // Format chart data with day labels
    const chartData = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().split('T')[0];
      const label = d.toLocaleDateString('en-US', { weekday: 'short' });
      const found = dailyStats.find((s) => s._id === key);
      chartData.push({ date: label, requests: found?.requests || 0, credits: found?.credits || 0 });
    }

    // Recent activity (last 20)
    const recentActivity = await UsageLog.find({ apiKeyId: { $in: apiKeyIds } })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();

    const activity = recentActivity.map((log) => {
      const endpoint = log.endpoint.split('?')[0];
      const ago = _timeAgo(log.createdAt);
      return {
        endpoint,
        time: ago,
        credits: log.creditsCharged,
        status: log.statusCode,
        responseTime: log.responseTime,
      };
    });

    // Per-endpoint breakdown (last 30 days)
    const endpointBreakdown = await UsageLog.aggregate([
      { $match: { apiKeyId: { $in: apiKeyIds }, createdAt: { $gte: thirtyDaysAgo } } },
      {
        $group: {
          _id: { $arrayElemAt: [{ $split: ['$endpoint', '?'] }, 0] },
          calls: { $sum: 1 },
          credits: { $sum: '$creditsCharged' },
          avgMs: { $avg: '$responseTime' },
        },
      },
      { $sort: { calls: -1 } },
    ]);

    const endpoints = endpointBreakdown.map((ep) => ({
      endpoint: ep._id,
      calls: ep.calls,
      credits: ep.credits,
      avgMs: Math.round(ep.avgMs || 0),
    }));

    // 30-day chart data
    const monthlyStats = await UsageLog.aggregate([
      { $match: { apiKeyId: { $in: apiKeyIds }, createdAt: { $gte: thirtyDaysAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          requests: { $sum: 1 },
          credits: { $sum: '$creditsCharged' },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    const monthlyChartData = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().split('T')[0];
      const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const found = monthlyStats.find((s) => s._id === key);
      monthlyChartData.push({ date: label, requests: found?.requests || 0, credits: found?.credits || 0 });
    }

    return successResponse(res, {
      requestsToday,
      creditsToday: creditsToday[0]?.total || 0,
      chartData,
      monthlyChartData,
      activity,
      endpoints,
    });
  } catch (err) {
    return serverError(res);
  }
});

// GET /auth/packs — public endpoint for credit pack listing
router.get('/packs', async (req, res) => {
  try {
    const packService = require('../services/packService');
    const packs = await packService.getActivePacks();
    return successResponse(res, packs);
  } catch (err) {
    return serverError(res);
  }
});

function _timeAgo(date) {
  const seconds = Math.floor((new Date() - new Date(date)) / 1000);
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

module.exports = router;
module.exports.jwtAuth = jwtAuth;
