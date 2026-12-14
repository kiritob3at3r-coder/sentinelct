const { Router } = require('express');
const TgUser = require('../../models/TgUser');
const TgTrackedAccount = require('../../models/TgTrackedAccount');
const config = require('../../config');
const { getStreamManager } = require('../../stream/subscriptions');
const log = require('../../utils/logger')('TMA:Accounts');

const router = Router();

// GET /tgbot/api/accounts?page=0&limit=25&search=pump
router.get('/', async (req, res) => {
  try {
    const page = Math.max(0, parseInt(req.query.page) || 0);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 25));
    const search = (req.query.search || '').trim().toLowerCase();

    const filter = { telegramUserId: req.tgUser.id };
    if (search) {
      filter.twitterUsername = { $regex: search, $options: 'i' };
    }

    const [accounts, total] = await Promise.all([
      TgTrackedAccount.find(filter)
        .sort({ addedAt: -1 })
        .skip(page * limit)
        .limit(limit)
        .lean(),
      TgTrackedAccount.countDocuments(filter),
    ]);

    res.json({ accounts, total, page, limit, totalPages: Math.ceil(total / limit) });
  } catch (err) {
    log.error('GET accounts error', { error: err.message });
    res.status(500).json({ error: 'Internal error' });
  }
});

// POST /tgbot/api/accounts — add account(s)
router.post('/', async (req, res) => {
  try {
    const { username } = req.body;
    if (!username) return res.status(400).json({ error: 'Username required' });

    const user = await TgUser.findOne({ telegramId: req.tgUser.id });
    if (!user) return res.status(404).json({ error: 'User not found' });

    if (user.trackedCount >= user.totalAccountLimit) {
      return res.status(400).json({ error: 'Account limit reached' });
    }

    const clean = username.replace(/^@/, '').toLowerCase().trim();

    const existing = await TgTrackedAccount.findOne({ telegramUserId: user.telegramId, twitterUsername: clean });
    if (existing) return res.status(400).json({ error: 'Already tracking' });

    // Validate via API
    const url = `${config.API_URL}/user/info?username=${encodeURIComponent(clean)}`;
    const apiRes = await fetch(url, {
      headers: { 'X-API-Key': config.INTERNAL_API_KEY },
      signal: AbortSignal.timeout(10000),
    });

    if (!apiRes.ok) return res.status(400).json({ error: 'Username not found' });
    const body = await apiRes.json();
    if (body.status !== 'success' || !body.data) return res.status(400).json({ error: 'Username not found' });

    const acc = await TgTrackedAccount.create({
      telegramUserId: user.telegramId,
      twitterUsername: clean,
      twitterId: body.data.id || null,
      displayName: body.data.name || clean,
      isActive: true,
    });

    user.trackedCount += 1;
    await user.save();

    const sm = getStreamManager();
    if (sm) sm.userAdded(user.telegramId, clean);

    res.json({ account: acc });
  } catch (err) {
    log.error('POST accounts error', { error: err.message });
    res.status(500).json({ error: 'Internal error' });
  }
});

// POST /tgbot/api/accounts/bulk
router.post('/bulk', async (req, res) => {
  try {
    const { usernames } = req.body;
    if (!Array.isArray(usernames) || usernames.length === 0) {
      return res.status(400).json({ error: 'Usernames array required' });
    }

    const user = await TgUser.findOne({ telegramId: req.tgUser.id });
    if (!user) return res.status(404).json({ error: 'User not found' });

    const remaining = user.totalAccountLimit - user.trackedCount;
    const toAdd = usernames.slice(0, remaining).map(u => u.replace(/^@/, '').toLowerCase().trim()).filter(Boolean);

    const results = { added: [], duplicate: [], notFound: [] };
    const sm = getStreamManager();

    for (const clean of toAdd) {
      const existing = await TgTrackedAccount.findOne({ telegramUserId: user.telegramId, twitterUsername: clean });
      if (existing) { results.duplicate.push(clean); continue; }

      try {
        const url = `${config.API_URL}/user/info?username=${encodeURIComponent(clean)}`;
        const apiRes = await fetch(url, {
          headers: { 'X-API-Key': config.INTERNAL_API_KEY },
          signal: AbortSignal.timeout(10000),
        });

        if (!apiRes.ok) { results.notFound.push(clean); continue; }
        const body = await apiRes.json();
        if (body.status !== 'success' || !body.data) { results.notFound.push(clean); continue; }

        await TgTrackedAccount.create({
          telegramUserId: user.telegramId,
          twitterUsername: clean,
          twitterId: body.data.id || null,
          displayName: body.data.name || clean,
          isActive: true,
        });

        results.added.push(clean);
        if (sm) sm.userAdded(user.telegramId, clean);
      } catch {
        results.notFound.push(clean);
      }
    }

    user.trackedCount += results.added.length;
    await user.save();

    res.json(results);
  } catch (err) {
    log.error('POST bulk error', { error: err.message });
    res.status(500).json({ error: 'Internal error' });
  }
});

// DELETE /tgbot/api/accounts/:username
router.delete('/:username', async (req, res) => {
  try {
    const username = req.params.username.toLowerCase();
    const user = await TgUser.findOne({ telegramId: req.tgUser.id });
    if (!user) return res.status(404).json({ error: 'User not found' });

    const acc = await TgTrackedAccount.findOneAndDelete({
      telegramUserId: user.telegramId,
      twitterUsername: username,
    });

    if (!acc) return res.status(404).json({ error: 'Account not found' });

    user.trackedCount = Math.max(0, user.trackedCount - 1);
    await user.save();

    const sm = getStreamManager();
    if (sm) sm.userRemoved(user.telegramId, username);

    res.json({ ok: true });
  } catch (err) {
    log.error('DELETE account error', { error: err.message });
    res.status(500).json({ error: 'Internal error' });
  }
});

// PATCH /tgbot/api/accounts/:username — toggle pause/active, set overrides
router.patch('/:username', async (req, res) => {
  try {
    const username = req.params.username.toLowerCase();
    const acc = await TgTrackedAccount.findOne({
      telegramUserId: req.tgUser.id,
      twitterUsername: username,
    });

    if (!acc) return res.status(404).json({ error: 'Account not found' });

    const { isActive, ...overrides } = req.body;

    if (typeof isActive === 'boolean') {
      acc.isActive = isActive;
      const sm = getStreamManager();
      if (sm) {
        if (isActive) sm.userAdded(req.tgUser.id, username);
        else sm.userRemoved(req.tgUser.id, username);
      }
    }

    // Apply notification overrides
    const toggleKeys = ['tweets', 'retweets', 'quotes', 'replies', 'deleted', 'photos', 'videos', 'contracts', 'profileChanges', 'suspensions', 'pinChanges'];
    for (const key of toggleKeys) {
      const field = `notify_${key}`;
      if (field in overrides) {
        acc[field] = overrides[field];
      }
    }

    await acc.save();
    res.json({ account: acc });
  } catch (err) {
    log.error('PATCH account error', { error: err.message });
    res.status(500).json({ error: 'Internal error' });
  }
});

module.exports = router;
