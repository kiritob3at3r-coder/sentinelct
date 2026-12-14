const { Router } = require('express');
const TgUser = require('../../models/TgUser');
const TgTrackedAccount = require('../../models/TgTrackedAccount');
const log = require('../../utils/logger')('TMA:Stats');

const router = Router();

// GET /tgbot/api/stats
router.get('/', async (req, res) => {
  try {
    const user = await TgUser.findOne({ telegramId: req.tgUser.id });
    if (!user) return res.status(404).json({ error: 'User not found' });

    const topAccounts = await TgTrackedAccount.find({ telegramUserId: user.telegramId })
      .sort({ alertCount: -1 })
      .limit(5)
      .lean();

    res.json({
      totalAlerts: user.totalAlertsReceived,
      totalContracts: user.totalContractsDetected,
      trackedCount: user.trackedCount,
      topAccounts: topAccounts.map(a => ({
        username: a.twitterUsername,
        alertCount: a.alertCount,
        lastAlertAt: a.lastAlertAt,
      })),
    });
  } catch (err) {
    log.error('GET stats error', { error: err.message });
    res.status(500).json({ error: 'Internal error' });
  }
});

module.exports = router;
