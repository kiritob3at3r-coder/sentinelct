const { Router } = require('express');
const TgUser = require('../../models/TgUser');
const log = require('../../utils/logger')('TMA:Settings');

const router = Router();

// PUT /tgbot/api/settings
router.put('/', async (req, res) => {
  try {
    const user = await TgUser.findOne({ telegramId: req.tgUser.id });
    if (!user) return res.status(404).json({ error: 'User not found' });

    const allowed = [
      'alertsEnabled', 'ocrEnabled',
      'notify_tweets', 'notify_retweets', 'notify_quotes', 'notify_replies',
      'notify_deleted', 'notify_photos', 'notify_videos', 'notify_contracts',
      'notify_profileChanges', 'notify_suspensions', 'notify_pinChanges',
      'preset_tweets', 'preset_retweets', 'preset_quotes', 'preset_replies',
      'preset_deleted', 'preset_photos', 'preset_videos', 'preset_contracts',
      'preset_profileChanges', 'preset_suspensions', 'preset_pinChanges',
    ];

    for (const key of allowed) {
      if (key in req.body && typeof req.body[key] === 'boolean') {
        user[key] = req.body[key];
      }
    }

    await user.save();
    res.json({ ok: true });
  } catch (err) {
    log.error('PUT settings error', { error: err.message });
    res.status(500).json({ error: 'Internal error' });
  }
});

module.exports = router;
