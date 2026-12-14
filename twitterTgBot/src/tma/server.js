/**
 * TMA (Telegram Mini App) Express router.
 * Mounts at /tgbot/api/* with initData authentication.
 */
const { Router } = require('express');
const { tmaAuth } = require('./auth');
const TgUser = require('../models/TgUser');
const log = require('../utils/logger')('TMA');

const accountsRoutes = require('./routes/accounts');
const settingsRoutes = require('./routes/settings');
const statsRoutes = require('./routes/stats');
const paymentsRoutes = require('./routes/payments');

const router = Router();

// All TMA API routes require initData auth
router.use(tmaAuth);

// GET /tgbot/api/me
router.get('/me', async (req, res) => {
  try {
    const user = await TgUser.findOne({ telegramId: req.tgUser.id }).lean();
    if (!user) return res.status(404).json({ error: 'User not found' });
    // Strip sensitive fields
    const { customBotToken, ...safeUser } = user;
    res.json({ user: safeUser });
  } catch (err) {
    log.error('GET /me error', { error: err.message });
    res.status(500).json({ error: 'Internal error' });
  }
});

router.use('/accounts', accountsRoutes);
router.use('/settings', settingsRoutes);
router.use('/stats', statsRoutes);
router.use('/payment', paymentsRoutes);
router.use('/promo', paymentsRoutes);

module.exports = router;
