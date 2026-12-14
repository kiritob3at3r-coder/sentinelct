const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const { REDIS_PREFIX } = require('../../config');
const User = require('../../db/models/User');
const Payment = require('../../db/models/Payment');
const UsageLog = require('../../db/models/UsageLog');
const MonitorAccount = require('../../db/models/MonitorAccount');
const PageView = require('../../db/models/PageView');
const { successResponse, badRequest, notFound, serverError } = require('../../utils/errors');

// ── GET /admin/overview — aggregate dashboard stats ─────────────────────────
router.get('/overview', async (req, res) => {
  try {
    const db = mongoose.connection.db;
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const [
      totalUsers,
      totalRevenue,
      activeApiKeys,
      totalCreditsSold,
      requestsToday,
      accountStats,
      healthScore,
    ] = await Promise.all([
      User.countDocuments(),
      Payment.aggregate([
        { $match: { status: { $in: ['confirmed', 'swept', 'credited'] } } },
        { $group: { _id: null, total: { $sum: '$priceUsd' } } },
      ]),
      User.countDocuments({ isActive: true, apiKey: { $exists: true, $ne: null } }),
      Payment.aggregate([
        { $match: { status: { $in: ['confirmed', 'swept', 'credited'] } } },
        { $group: { _id: null, total: { $sum: '$creditsGranted' } } },
      ]),
      UsageLog.countDocuments({ createdAt: { $gte: todayStart } }),
      db.collection('twitter_accounts').aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]).toArray(),
      (async () => {
        const redis = req.app.locals.redis;
        if (!redis) return 100;
        const s = await redis.get('twapi:health_score').catch(() => null);
        return s !== null ? parseInt(s, 10) : 100;
      })(),
    ]);

    // Active streams from Redis
    let activeStreams = 0;
    const redis = req.app.locals.redis;
    if (redis) {
      const s = await redis.get('twapi:stream_clients').catch(() => null);
      if (s) activeStreams = parseInt(s, 10);
    }

    const accountTotal = accountStats.reduce((s, a) => s + a.count, 0);
    const accountActive = accountStats.find(a => a._id === 'active')?.count || 0;

    // Revenue last 30 days (per day)
    const revenueChart = await Payment.aggregate([
      { $match: { status: { $in: ['confirmed', 'swept', 'credited'] }, createdAt: { $gte: thirtyDaysAgo } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, revenue: { $sum: '$priceUsd' } } },
      { $sort: { _id: 1 } },
    ]);

    // Requests last 7 days (per day)
    const requestsChart = await UsageLog.aggregate([
      { $match: { createdAt: { $gte: sevenDaysAgo } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, requests: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]);

    // New users last 30 days (per day)
    const usersChart = await User.aggregate([
      { $match: { createdAt: { $gte: thirtyDaysAgo } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, users: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]);

    // Fill in gaps for charts
    const fillChart = (data, days, key) => {
      const result = [];
      for (let i = days - 1; i >= 0; i--) {
        const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
        const dateKey = d.toISOString().split('T')[0];
        const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        const found = data.find(r => r._id === dateKey);
        result.push({ date: label, [key]: found ? found[key] : 0 });
      }
      return result;
    };

    return successResponse(res, {
      totalUsers,
      totalRevenue: totalRevenue[0]?.total || 0,
      activeApiKeys,
      totalCreditsSold: totalCreditsSold[0]?.total || 0,
      requestsToday,
      activeStreams,
      healthScore,
      accounts: { active: accountActive, total: accountTotal },
      revenueChart: fillChart(revenueChart, 30, 'revenue'),
      requestsChart: fillChart(requestsChart, 7, 'requests'),
      usersChart: fillChart(usersChart, 30, 'users'),
    });
  } catch (err) {
    return serverError(res);
  }
});

// ── GET /admin/users — list all users ────────────────────────────────────────
router.get('/users', async (req, res) => {
  try {
    const users = await User.find()
      .select('-password -apiKeyHash -apiKeyEncrypted -__v')
      .sort({ createdAt: -1 })
      .lean();

    // Get request counts for each user
    const userIds = users.map(u => u._id);
    const requestCounts = await UsageLog.aggregate([
      { $match: { apiKeyId: { $in: userIds } } },
      { $group: { _id: '$apiKeyId', total: { $sum: 1 } } },
    ]);
    const countMap = {};
    requestCounts.forEach(r => { countMap[r._id.toString()] = r.total; });

    const result = users.map(u => ({
      ...u,
      apiKey: u.apiKey ? u.apiKey.substring(0, 12) + '...' : null,
      totalRequests: countMap[u._id.toString()] || 0,
    }));

    return successResponse(res, result);
  } catch (err) {
    return serverError(res);
  }
});

// ── GET /admin/users/:id — user detail ──────────────────────────────────────
router.get('/users/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id)
      .select('-password -apiKeyHash -apiKeyEncrypted -__v')
      .lean();
    if (!user) return notFound(res, 'User');

    user.apiKey = user.apiKey ? user.apiKey.substring(0, 12) + '...' : null;

    const [payments, tickets, totalRequests, recentActivity] = await Promise.all([
      Payment.find({ userId: user._id }).sort({ createdAt: -1 }).lean(),
      mongoose.connection.db.collection('tickets').find({ userId: user._id }).sort({ createdAt: -1 }).toArray(),
      UsageLog.countDocuments({ apiKeyId: user._id }),
      UsageLog.find({ apiKeyId: user._id }).sort({ createdAt: -1 }).limit(20).lean(),
    ]);

    return successResponse(res, { user, payments, tickets, totalRequests, recentActivity });
  } catch (err) {
    return serverError(res);
  }
});

// ── PUT /admin/users/:id — update user ──────────────────────────────────────
router.put('/users/:id', async (req, res) => {
  const { isActive, isSuspended, suspendedReason, credits, addCredits, isAdmin, plan } = req.body;

  try {
    const user = await User.findById(req.params.id);
    if (!user) return notFound(res, 'User');

    if (isActive !== undefined) user.isActive = isActive;
    if (isSuspended !== undefined) user.isSuspended = isSuspended;
    if (suspendedReason !== undefined) user.suspendedReason = suspendedReason;
    if (credits !== undefined) user.credits = credits;
    if (addCredits !== undefined) user.credits = (user.credits || 0) + addCredits;
    if (isAdmin !== undefined) user.isAdmin = isAdmin;
    if (plan !== undefined) user.plan = plan;
    await user.save();

    return successResponse(res, { message: 'User updated', user: user.toSafeObject() });
  } catch (err) {
    return serverError(res);
  }
});

// ── GET /admin/payments — list all payments ─────────────────────────────────
router.get('/payments', async (req, res) => {
  try {
    const { status, chain, from, to } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (chain) filter.chain = chain;
    if (from || to) {
      filter.createdAt = {};
      if (from) filter.createdAt.$gte = new Date(from);
      if (to) filter.createdAt.$lte = new Date(to);
    }

    const payments = await Payment.find(filter).sort({ createdAt: -1 }).limit(500).lean();

    // Attach user emails
    const userIds = [...new Set(payments.map(p => p.userId?.toString()).filter(Boolean))];
    const users = await User.find({ _id: { $in: userIds } }, 'email name').lean();
    const userMap = {};
    users.forEach(u => { userMap[u._id.toString()] = u; });

    const result = payments.map(p => ({
      ...p,
      userEmail: userMap[p.userId?.toString()]?.email || 'unknown',
      userName: userMap[p.userId?.toString()]?.name || 'unknown',
    }));

    return successResponse(res, result);
  } catch (err) {
    return serverError(res);
  }
});

// ── GET /admin/payments/stats — revenue summary ─────────────────────────────
router.get('/payments/stats', async (req, res) => {
  try {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const confirmedFilter = { status: { $in: ['confirmed', 'swept', 'credited'] } };

    const [today, week, month, total] = await Promise.all([
      Payment.aggregate([
        { $match: { ...confirmedFilter, createdAt: { $gte: todayStart } } },
        { $group: { _id: null, revenue: { $sum: '$priceUsd' }, count: { $sum: 1 } } },
      ]),
      Payment.aggregate([
        { $match: { ...confirmedFilter, createdAt: { $gte: weekStart } } },
        { $group: { _id: null, revenue: { $sum: '$priceUsd' }, count: { $sum: 1 } } },
      ]),
      Payment.aggregate([
        { $match: { ...confirmedFilter, createdAt: { $gte: monthStart } } },
        { $group: { _id: null, revenue: { $sum: '$priceUsd' }, count: { $sum: 1 } } },
      ]),
      Payment.aggregate([
        { $match: confirmedFilter },
        { $group: { _id: null, revenue: { $sum: '$priceUsd' }, count: { $sum: 1 } } },
      ]),
    ]);

    return successResponse(res, {
      today: { revenue: today[0]?.revenue || 0, count: today[0]?.count || 0 },
      week: { revenue: week[0]?.revenue || 0, count: week[0]?.count || 0 },
      month: { revenue: month[0]?.revenue || 0, count: month[0]?.count || 0 },
      total: { revenue: total[0]?.revenue || 0, count: total[0]?.count || 0 },
    });
  } catch (err) {
    return serverError(res);
  }
});

// ── GET /admin/logs — paginated request logs with search & filters ───────────
router.get('/logs', async (req, res) => {
  try {
    const { status, endpoint, errors, user, method, from, to } = req.query;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(500, Math.max(1, parseInt(req.query.limit, 10) || 100));

    const filter = {};
    if (status) filter.statusCode = parseInt(status, 10);
    if (endpoint) filter.endpoint = { $regex: endpoint, $options: 'i' };
    if (errors === '5xx') filter.statusCode = { $gte: 500 };
    else if (errors === '4xx') filter.statusCode = { $gte: 400, $lt: 500 };
    else if (errors === 'true') filter.statusCode = { $gte: 500 };
    if (method) filter.method = method.toUpperCase();
    if (from || to) {
      filter.createdAt = {};
      if (from) filter.createdAt.$gte = new Date(from);
      if (to) filter.createdAt.$lte = new Date(to);
    }

    // User email search — lookup User IDs by email, then filter logs
    if (user) {
      const matchingUsers = await User.find(
        { email: { $regex: user, $options: 'i' } },
        '_id'
      ).lean();
      const userIds = matchingUsers.map(u => u._id);
      if (userIds.length === 0) {
        return successResponse(res, {
          logs: [],
          pagination: { page, limit, total: 0, pages: 0 },
        });
      }
      filter.apiKeyId = { $in: userIds };
    }

    const skip = (page - 1) * limit;

    const [total, logs] = await Promise.all([
      UsageLog.countDocuments(filter),
      UsageLog.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    // Map apiKeyId to user emails
    const keyIds = [...new Set(logs.map(l => l.apiKeyId?.toString()).filter(Boolean))];
    const users = await User.find({ _id: { $in: keyIds } }, 'email apiKey').lean();
    const userMap = {};
    users.forEach(u => { userMap[u._id.toString()] = u; });

    const enrichedLogs = logs.map(l => ({
      ...l,
      apiKeyPrefix: userMap[l.apiKeyId?.toString()]?.apiKey?.substring(0, 8) || l.apiKeyId?.toString().substring(0, 8) || '—',
      userEmail: userMap[l.apiKeyId?.toString()]?.email || '—',
    }));

    // Aggregate error counts across all logs (not just current page)
    const [statusCounts] = await UsageLog.aggregate([
      { $group: {
        _id: null,
        total: { $sum: 1 },
        success: { $sum: { $cond: [{ $and: [{ $gte: ['$statusCode', 200] }, { $lt: ['$statusCode', 300] }] }, 1, 0] } },
        client: { $sum: { $cond: [{ $and: [{ $gte: ['$statusCode', 400] }, { $lt: ['$statusCode', 500] }] }, 1, 0] } },
        server: { $sum: { $cond: [{ $gte: ['$statusCode', 500] }, 1, 0] } },
      } },
    ]) || {};

    return successResponse(res, {
      logs: enrichedLogs,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      counts: {
        total: statusCounts?.total || 0,
        success: statusCounts?.success || 0,
        clientErrors: statusCounts?.client || 0,
        serverErrors: statusCounts?.server || 0,
      },
    });
  } catch (err) {
    return serverError(res);
  }
});

// ── GET /admin/health — system health (JWT-protected mirror) ─────────────────
router.get('/health', async (req, res) => {
  try {
    const db = mongoose.connection.db;

    const [
      accountCount,
      activeAccounts,
      suspendedAccounts,
      listCount,
      monitorCount,
      tweetCount,
      pendingRequests,
    ] = await Promise.all([
      db.collection('twitter_accounts').countDocuments(),
      db.collection('twitter_accounts').countDocuments({ status: 'active' }),
      db.collection('twitter_accounts').countDocuments({ status: 'suspended' }),
      db.collection('twitter_lists').countDocuments({ isActive: true }),
      db.collection('monitor_accounts').countDocuments({ isActive: true }),
      db.collection('tweets').estimatedDocumentCount(),
      db.collection('scrape_requests').countDocuments({ status: 'pending' }),
    ]);

    const redis = req.app.locals.redis;
    let healthScore = 100;
    if (redis) {
      try {
        const score = await redis.get('twapi:health_score');
        if (score !== null) healthScore = parseInt(score, 10);
      } catch (_) {}
    }

    return successResponse(res, {
      status: healthScore >= 50 ? 'healthy' : (healthScore >= 25 ? 'degraded' : 'critical'),
      healthScore,
      mongodb: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
      redis: redis ? 'connected' : 'disconnected',
      accounts: { total: accountCount, active: activeAccounts, suspended: suspendedAccounts },
      lists: listCount,
      monitoredAccounts: monitorCount,
      tweetsStored: tweetCount,
      pendingScrapeRequests: pendingRequests,
      uptime: Math.floor(process.uptime()),
    });
  } catch (err) {
    return serverError(res);
  }
});

// ── GET /admin/accounts — twitter account pool (paginated, filterable) ───────
router.get('/accounts', async (req, res) => {
  try {
    const db = mongoose.connection.db;
    const { pool, status, search } = req.query;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(500, Math.max(1, parseInt(req.query.limit, 10) || 50));

    const filter = {};
    if (pool) filter.pool = pool;
    if (status) filter.status = status;
    if (search) filter.username = { $regex: search, $options: 'i' };

    const projection = { ct0: 0, authToken: 0, password: 0, email: 0 };
    const skip = (page - 1) * limit;

    const col = db.collection('twitter_accounts');
    const [total, accounts, poolCounts, statusCounts] = await Promise.all([
      col.countDocuments(filter),
      col.find(filter, { projection }).sort({ createdAt: -1 }).skip(skip).limit(limit).toArray(),
      col.aggregate([{ $group: { _id: '$pool', count: { $sum: 1 } } }]).toArray(),
      col.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]).toArray(),
    ]);

    const pools = {};
    poolCounts.forEach(p => { pools[p._id] = p.count; });
    const statuses = {};
    statusCounts.forEach(s => { statuses[s._id] = s.count; });

    return successResponse(res, {
      accounts,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      pools,
      statuses,
    });
  } catch (err) {
    return serverError(res);
  }
});

// ── POST /admin/accounts — add a twitter account ────────────────────────────
router.post('/accounts', async (req, res) => {
  try {
    const { username, pool, ct0, auth_token } = req.body;
    if (!username) return badRequest(res, 'username is required');

    const db = mongoose.connection.db;
    const doc = {
      username: username.toLowerCase().replace('@', '').trim(),
      pool: pool || 'ondemand',
      status: (ct0 && auth_token) ? 'active' : 'needs_login',
      ct0: ct0 || null,
      authToken: auth_token || null,
      listsOwned: [],
      requestsThisWindow: 0,
      totalRequests: 0,
      errorCount: 0,
      createdAt: new Date(),
    };

    const result = await db.collection('twitter_accounts').updateOne(
      { username: doc.username },
      { $set: doc, $setOnInsert: { username: doc.username } },
      { upsert: true },
    );

    // Notify scraper to hot-reload this account
    const redis = req.app.locals.redis;
    if (redis) {
      await redis.publish(`${REDIS_PREFIX}account_pool`, JSON.stringify({ action: 'add', username: doc.username }));
    }

    return successResponse(res, { message: result.upsertedCount ? 'Account added' : 'Account updated', username: doc.username });
  } catch (err) {
    return serverError(res);
  }
});

// ── DELETE /admin/accounts/:username — delete a twitter account ─────────────
router.delete('/accounts/:username', async (req, res) => {
  try {
    const db = mongoose.connection.db;
    const result = await db.collection('twitter_accounts').deleteOne({
      username: req.params.username,
    });
    if (result.deletedCount === 0) return notFound(res, 'Account');

    // Notify scraper to remove this account from pool
    const redis = req.app.locals.redis;
    if (redis) {
      await redis.publish(`${REDIS_PREFIX}account_pool`, JSON.stringify({ action: 'remove', username: req.params.username }));
    }

    return successResponse(res, { message: 'Account deleted' });
  } catch (err) {
    return serverError(res);
  }
});

// ── GET /admin/monitored — all monitored accounts ───────────────────────────
router.get('/monitored', async (req, res) => {
  try {
    const accounts = await MonitorAccount.find().sort({ createdAt: -1 }).lean();
    return successResponse(res, accounts);
  } catch (err) {
    return serverError(res);
  }
});

// ── POST /admin/monitored/add — add account ─────────────────────────────────
router.post('/monitored/add', async (req, res) => {
  const { username } = req.body;
  if (!username) return badRequest(res, 'username is required');

  try {
    const account = await MonitorAccount.findOneAndUpdate(
      { username: username.toLowerCase().replace('@', '') },
      { $set: { isActive: true, source: 'admin' }, $setOnInsert: { username: username.toLowerCase().replace('@', '') } },
      { upsert: true, new: true },
    );
    return successResponse(res, account);
  } catch (err) {
    return serverError(res);
  }
});

// ── POST /admin/monitored/remove — remove account ──────────────────────────
router.post('/monitored/remove', async (req, res) => {
  const { username } = req.body;
  if (!username) return badRequest(res, 'username is required');

  try {
    await MonitorAccount.findOneAndUpdate(
      { username: username.toLowerCase().replace('@', '') },
      { $set: { isActive: false } },
    );
    return successResponse(res, { message: 'Account removed' });
  } catch (err) {
    return serverError(res);
  }
});

// ── POST /admin/monitored/bulk — bulk add accounts ──────────────────────────
router.post('/monitored/bulk', async (req, res) => {
  const { usernames } = req.body;
  if (!usernames || !Array.isArray(usernames)) return badRequest(res, 'usernames array required');

  try {
    const ops = usernames.map(u => ({
      updateOne: {
        filter: { username: u.toLowerCase().replace('@', '').trim() },
        update: { $set: { isActive: true, source: 'admin' }, $setOnInsert: { username: u.toLowerCase().replace('@', '').trim() } },
        upsert: true,
      },
    }));
    const result = await MonitorAccount.bulkWrite(ops);
    return successResponse(res, { added: result.upsertedCount, modified: result.modifiedCount });
  } catch (err) {
    return serverError(res);
  }
});

// ── GET /admin/analytics — visitor analytics dashboard ────────────────────────
router.get('/analytics', async (req, res) => {
  try {
    const days = Math.min(90, Math.max(1, parseInt(req.query.range, 10) || 30));
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const match = { timestamp: { $gte: since } };

    const [
      dailyVisitors,
      topPages,
      trafficSources,
      deviceStats,
      browserStats,
      osStats,
      totalStats,
      bounceData,
    ] = await Promise.all([
      // Daily unique visitors
      PageView.aggregate([
        { $match: match },
        { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$timestamp' } }, visitors: { $addToSet: '$visitorId' } } },
        { $project: { _id: 1, visitors: { $size: '$visitors' } } },
        { $sort: { _id: 1 } },
      ]),
      // Top pages
      PageView.aggregate([
        { $match: match },
        { $group: { _id: '$path', views: { $sum: 1 } } },
        { $sort: { views: -1 } },
        { $limit: 10 },
        { $project: { path: '$_id', views: 1, _id: 0 } },
      ]),
      // Traffic sources
      PageView.aggregate([
        { $match: match },
        { $group: { _id: '$source', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $project: { source: '$_id', count: 1, _id: 0 } },
      ]),
      // Devices
      PageView.aggregate([
        { $match: match },
        { $group: { _id: '$device', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $project: { device: '$_id', count: 1, _id: 0 } },
      ]),
      // Browsers
      PageView.aggregate([
        { $match: match },
        { $group: { _id: '$browser', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 8 },
        { $project: { browser: '$_id', count: 1, _id: 0 } },
      ]),
      // Operating systems
      PageView.aggregate([
        { $match: match },
        { $group: { _id: '$os', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 8 },
        { $project: { os: '$_id', count: 1, _id: 0 } },
      ]),
      // Totals: page views, unique visitors, sessions
      PageView.aggregate([
        { $match: match },
        { $group: {
          _id: null,
          pageViews: { $sum: 1 },
          uniqueVisitors: { $addToSet: '$visitorId' },
          sessions: { $addToSet: '$sessionId' },
        } },
        { $project: {
          pageViews: 1,
          uniqueVisitors: { $size: '$uniqueVisitors' },
          sessions: { $size: '$sessions' },
        } },
      ]),
      // Bounce rate (sessions with only 1 page view)
      PageView.aggregate([
        { $match: match },
        { $group: { _id: '$sessionId', pageCount: { $sum: 1 } } },
        { $group: {
          _id: null,
          total: { $sum: 1 },
          bounced: { $sum: { $cond: [{ $eq: ['$pageCount', 1] }, 1, 0] } },
        } },
      ]),
    ]);

    // Fill date gaps for chart continuity
    const now = new Date();
    const filledDaily = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const dateKey = d.toISOString().split('T')[0];
      const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const found = dailyVisitors.find(r => r._id === dateKey);
      filledDaily.push({ date: label, visitors: found ? found.visitors : 0 });
    }

    const totals = totalStats[0] || { pageViews: 0, uniqueVisitors: 0, sessions: 0 };
    const bounce = bounceData[0];
    const bounceRate = bounce && bounce.total > 0
      ? Math.round((bounce.bounced / bounce.total) * 100)
      : 0;

    return successResponse(res, {
      totals: {
        pageViews: totals.pageViews,
        uniqueVisitors: totals.uniqueVisitors,
        sessions: totals.sessions,
        bounceRate,
      },
      dailyVisitors: filledDaily,
      topPages,
      trafficSources,
      devices: deviceStats,
      browsers: browserStats,
      operatingSystems: osStats,
    });
  } catch (err) {
    return serverError(res);
  }
});

module.exports = router;
