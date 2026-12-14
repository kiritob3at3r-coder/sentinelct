const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const { successResponse, serverError } = require('../../utils/errors');

// ── GET /admin/dashboard/telegram — TG bot aggregate stats ───────────────────
router.get('/', async (req, res) => {
  try {
    const db = mongoose.connection.db;
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const users = db.collection('tg_users');
    const accounts = db.collection('tg_tracked_accounts');
    const payments = db.collection('tg_payments');

    const confirmedFilter = { status: { $in: ['confirmed', 'swept', 'credited'] } };

    const [
      totalUsers,
      usersToday,
      usersWeek,
      usersMonth,
      planDistribution,
      totalTrackedAccounts,
      activeTrackedAccounts,
      uniqueTrackedUsernames,
      totalAlerts,
      totalContracts,
      revenueTotal,
      revenueMonth,
      revenueWeek,
      revenueToday,
      paymentCount,
      destDistribution,
      usersChart,
      revenueChart,
      topTracked,
      recentUsers,
      recentPayments,
    ] = await Promise.all([
      users.countDocuments(),
      users.countDocuments({ createdAt: { $gte: todayStart } }),
      users.countDocuments({ createdAt: { $gte: sevenDaysAgo } }),
      users.countDocuments({ createdAt: { $gte: thirtyDaysAgo } }),
      users.aggregate([
        { $group: { _id: '$plan', count: { $sum: 1 } } },
      ]).toArray(),
      accounts.countDocuments(),
      accounts.countDocuments({ isActive: true }),
      accounts.distinct('twitterUsername', { isActive: true }).then(arr => arr.length),
      users.aggregate([
        { $group: { _id: null, total: { $sum: '$totalAlertsReceived' } } },
      ]).toArray(),
      users.aggregate([
        { $group: { _id: null, total: { $sum: '$totalContractsDetected' } } },
      ]).toArray(),
      payments.aggregate([
        { $match: confirmedFilter },
        { $group: { _id: null, revenue: { $sum: '$priceUsd' }, count: { $sum: 1 } } },
      ]).toArray(),
      payments.aggregate([
        { $match: { ...confirmedFilter, createdAt: { $gte: new Date(now.getFullYear(), now.getMonth(), 1) } } },
        { $group: { _id: null, revenue: { $sum: '$priceUsd' }, count: { $sum: 1 } } },
      ]).toArray(),
      payments.aggregate([
        { $match: { ...confirmedFilter, createdAt: { $gte: sevenDaysAgo } } },
        { $group: { _id: null, revenue: { $sum: '$priceUsd' }, count: { $sum: 1 } } },
      ]).toArray(),
      payments.aggregate([
        { $match: { ...confirmedFilter, createdAt: { $gte: todayStart } } },
        { $group: { _id: null, revenue: { $sum: '$priceUsd' }, count: { $sum: 1 } } },
      ]).toArray(),
      payments.countDocuments(),
      users.aggregate([
        { $group: { _id: '$alertDestination', count: { $sum: 1 } } },
      ]).toArray(),
      // New users per day (last 30 days)
      users.aggregate([
        { $match: { createdAt: { $gte: thirtyDaysAgo } } },
        { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]).toArray(),
      // Revenue per day (last 30 days)
      payments.aggregate([
        { $match: { ...confirmedFilter, createdAt: { $gte: thirtyDaysAgo } } },
        { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, revenue: { $sum: '$priceUsd' } } },
        { $sort: { _id: 1 } },
      ]).toArray(),
      // Top tracked usernames
      accounts.aggregate([
        { $match: { isActive: true } },
        { $group: { _id: '$twitterUsername', subscribers: { $sum: 1 }, alerts: { $sum: '$alertCount' } } },
        { $sort: { subscribers: -1 } },
        { $limit: 15 },
      ]).toArray(),
      // Recent users (last 10)
      users.find({}, { projection: { telegramId: 1, username: 1, firstName: 1, plan: 1, trackedCount: 1, totalAccountLimit: 1, createdAt: 1, totalAlertsReceived: 1 } })
        .sort({ createdAt: -1 }).limit(10).toArray(),
      // Recent payments (last 10)
      payments.find({}, { projection: { telegramUserId: 1, type: 1, plan: 1, priceUsd: 1, chain: 1, tokenSymbol: 1, status: 1, createdAt: 1 } })
        .sort({ createdAt: -1 }).limit(10).toArray(),
    ]);

    // Fill date gaps for charts
    const fillChart = (data, days, key) => {
      const result = [];
      for (let i = days - 1; i >= 0; i--) {
        const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
        const dateKey = d.toISOString().split('T')[0];
        const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        const found = data.find(r => r._id === dateKey);
        result.push({ date: label, [key]: found ? found[key] || found.count || 0 : 0 });
      }
      return result;
    };

    // Build plan distribution map
    const plans = {};
    planDistribution.forEach(p => { plans[p._id || 'none'] = p.count; });

    // Build destination distribution map
    const destinations = {};
    destDistribution.forEach(d => { destinations[d._id || 'dm'] = d.count; });

    return successResponse(res, {
      users: {
        total: totalUsers,
        today: usersToday,
        week: usersWeek,
        month: usersMonth,
        plans,
        destinations,
      },
      accounts: {
        total: totalTrackedAccounts,
        active: activeTrackedAccounts,
        uniqueUsernames: uniqueTrackedUsernames,
      },
      alerts: {
        total: totalAlerts[0]?.total || 0,
        contracts: totalContracts[0]?.total || 0,
      },
      revenue: {
        total: { revenue: revenueTotal[0]?.revenue || 0, count: revenueTotal[0]?.count || 0 },
        month: { revenue: revenueMonth[0]?.revenue || 0, count: revenueMonth[0]?.count || 0 },
        week: { revenue: revenueWeek[0]?.revenue || 0, count: revenueWeek[0]?.count || 0 },
        today: { revenue: revenueToday[0]?.revenue || 0, count: revenueToday[0]?.count || 0 },
        totalPayments: paymentCount,
      },
      charts: {
        users: fillChart(usersChart, 30, 'count'),
        revenue: fillChart(revenueChart, 30, 'revenue'),
      },
      topTracked,
      recentUsers,
      recentPayments,
    });
  } catch (err) {
    return serverError(res);
  }
});

module.exports = router;
