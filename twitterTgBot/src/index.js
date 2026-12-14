const mongoose = require('mongoose');
const https = require('https');
const express = require('express');
const config = require('./config');
const log = require('./utils/logger')('Main');

function tgApiGet(method, params = {}, timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    const qs = new URLSearchParams(params).toString();
    const url = `https://api.telegram.org/bot${config.TG_BOT_TOKEN}/${method}${qs ? '?' + qs : ''}`;
    const req = https.get(url, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); } catch { resolve(null); }
      });
    });
    req.on('error', reject);
    req.setTimeout(timeoutMs, () => { req.destroy(); reject(new Error('timeout')); });
  });
}

// ── Boot ────────────────────────────────────────────────────────

function validateEnv() {
  const required = ['TG_BOT_TOKEN', 'MONGODB_URI', 'REDIS_URL'];
  const missing = required.filter(k => !config[k]);
  if (missing.length) {
    throw new Error(`Missing required env vars: ${missing.join(', ')}`);
  }
  const warned = [];
  if (!config.INTERNAL_API_KEY || config.INTERNAL_API_KEY.includes('placeholder')) {
    warned.push('INTERNAL_API_KEY (stream disabled)');
  }
  if (!config.PAYMENT.SEED_PHRASE) {
    warned.push('PAYMENT_SEED_PHRASE (payments disabled)');
  }
  if (!config.AES_KEY) {
    warned.push('AES_KEY (custom bot encryption disabled)');
  }
  if (warned.length) {
    log.warn('Optional env vars missing', { missing: warned });
  }
}

async function boot() {
  validateEnv();
  log.info('Starting SentinelCT Telegram Bot', { port: config.PORT });

  // 1. Connect MongoDB + Redis cache
  await mongoose.connect(config.MONGODB_URI);
  log.info('MongoDB connected');

  const { initRedis, getRedis } = require('./services/redis');
  await initRedis();

  // 2. Set up Express (for TMA + future webhook endpoints)
  const app = express();
  app.use(express.json());

  app.get('/health', (req, res) => {
    const streamClient = require('./stream/client');
    const { getQueue } = require('./alerts/queue');
    const { getRedis } = require('./services/redis');
    const redis = getRedis();
    res.json({
      status: 'ok',
      uptime: Math.floor(process.uptime()),
      stream: streamClient.isConnected() ? 'connected' : 'disconnected',
      mongo: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
      redis: redis?.status === 'ready' ? 'connected' : (redis?.status || 'disconnected'),
      queue: getQueue().length,
      memory: Math.round(process.memoryUsage().rss / 1024 / 1024) + 'MB',
    });
  });

  // TMA API routes (nginx strips /tgbot/ prefix, so mount at /api)
  const tmaServer = require('./tma/server');
  app.use('/api', tmaServer);

  // TMA static serving
  const path = require('path');
  app.use('/tma', express.static(path.join(__dirname, '..', 'tma', 'dist')));

  const server = app.listen(config.PORT, () => {
    log.info(`Express listening on port ${config.PORT}`);
  });

  // 3. Set up Telegraf bot
  const bot = require('./bot/bot');
  const { registerStart } = require('./bot/start');
  const { registerMenu } = require('./bot/menu');
  const { registerAccounts } = require('./bot/accounts');
  const { registerSettings } = require('./bot/settings');
  const { registerPlan } = require('./bot/plan');
  const { registerStats } = require('./bot/stats');
  const { registerHelp } = require('./bot/help');
  const { registerMessageHandler } = require('./bot/messageHandler');

  // Register all handlers (order matters — specific before generic)
  registerStart(bot);
  registerMenu(bot);
  registerAccounts(bot);
  registerSettings(bot);
  registerPlan(bot);
  registerStats(bot);
  registerHelp(bot);
  registerMessageHandler(bot); // Must be last — catches free text

  // 4. Initialize stream subscriptions
  const { createStreamManager } = require('./stream/subscriptions');
  const sm = createStreamManager();
  const usernames = await sm.loadFromDb();

  // 4b. Add narrative pump system subscriptions (monitored accounts)
  if (process.env.NP_ENABLED !== 'false') {
    try {
      const { MONITORED_USERNAMES } = require('./narrativePump/config');
      sm.addSystemSubscriptions(MONITORED_USERNAMES);
      // Merge into initial usernames for WebSocket connect
      for (const u of MONITORED_USERNAMES) {
        if (!usernames.includes(u)) usernames.push(u);
      }
    } catch (err) {
      console.error('[NarrativePump] Failed to load system subscriptions:', err.message);
    }
  }

  // 5. Connect stream client
  const streamClient = require('./stream/client');
  const dispatcher = require('./alerts/dispatcher');

  sm.setCallbacks({
    onSubscribe: (username) => streamClient.subscribeUsername(username),
    onUnsubscribe: (username) => streamClient.unsubscribeUsername(username),
    onBulkSubscribe: (usernames) => streamClient.bulkSubscribe(usernames),
    onBulkUnsubscribe: (usernames) => streamClient.bulkUnsubscribe(usernames),
  });

  streamClient.setHandlers({
    onTweet: (data) => dispatcher.handleTweet(data),
    onDeleted: (data) => dispatcher.handleDeleted(data),
    onContract: (data) => dispatcher.handleTweet(data), // Contracts come as tweets
  });

  streamClient.connect(usernames);

  // 6. Start event listeners + jobs
  // profileListener handles profile changes, suspensions, and pin changes via Redis
  // (all detected by Product 1's profile_checker.py)
  const profileListener = require('./events/profileListener');
  const expiryChecker = require('./jobs/expiryChecker');
  const usernameResolver = require('./jobs/usernameResolver');

  profileListener.start();
  expiryChecker.start();
  usernameResolver.start();

  // 6b. Start payment monitor + sweep
  const paymentMonitor = require('./payments/monitor');
  const sweepService = require('./payments/sweep');
  paymentMonitor.start();
  sweepService.start();

  // 7. Launch bot — custom short-poll to avoid 409 conflicts with external poller
  bot.botInfo = await bot.telegram.getMe();
  log.info(`Bot identity: @${bot.botInfo.username}`);

  // Set the menu button (bottom-left of chat) to open the Mini App
  await bot.telegram.setChatMenuButton({
    menuButton: { type: 'web_app', text: 'SentinelCT', web_app: { url: config.TMA_URL } },
  }).catch(() => {});

  // Delete any webhook (we'll poll manually)
  await tgApiGet('deleteWebhook', { drop_pending_updates: 'true' });

  // Long-poll loop — Telegram holds the connection open and returns instantly
  // when an update arrives, so button clicks feel near-instant.
  let offset = 0;
  let running = true;
  let consecutiveErrors = 0;
  const POLL_TIMEOUT = 25; // seconds — Telegram holds connection, returns immediately on update

  const poll = async () => {
    while (running) {
      try {
        const params = { limit: '100', timeout: String(POLL_TIMEOUT) };
        if (offset > 0) params.offset = String(offset);
        const resp = await tgApiGet('getUpdates', params, (POLL_TIMEOUT + 5) * 1000);

        if (resp?.ok && Array.isArray(resp.result)) {
          consecutiveErrors = 0;
          if (resp.result.length > 1) {
            log.info(`Received ${resp.result.length} updates`);
          }
          for (const update of resp.result) {
            offset = update.update_id + 1;
            bot.handleUpdate(update).catch((err) => {
              log.error('Update handler error', { error: err.message, updateId: update.update_id });
            });
          }
          // No sleep — immediately start next long poll
          continue;
        } else if (resp?.error_code === 409) {
          consecutiveErrors++;
          await new Promise(r => setTimeout(r, 2000));
          continue;
        }
      } catch (err) {
        consecutiveErrors++;
        const delay = consecutiveErrors > 10 ? 5000 : 1000;
        if (consecutiveErrors > 10) {
          log.error('Too many consecutive poll errors', { error: err.message });
        }
        await new Promise(r => setTimeout(r, delay));
      }
    }
  };

  // Start polling in background (don't await)
  poll().catch((err) => log.error('Poll loop crashed', { error: err.message }));
  log.info('Bot launched (long-poll mode)');

  // Notify admin
  if (config.ADMIN_TELEGRAM_ID) {
    try {
      await bot.telegram.sendMessage(
        config.ADMIN_TELEGRAM_ID,
        `✅ SentinelCT TG Bot started\n\nTracking ${usernames.length} usernames\nPort: ${config.PORT}`
      );
    } catch {
      // Admin notification is best-effort
    }
  }

  // ─��� Graceful shutdown ─────────────────────────────────────────
  const shutdown = async (signal) => {
    log.info(`${signal} received, shutting down...`);
    running = false;
    profileListener.stop();
    expiryChecker.stop();
    usernameResolver.stop();
    paymentMonitor.stop();
    sweepService.stop();
    streamClient.disconnect();
    try { getRedis()?.disconnect(); } catch {}
    server.close();
    await mongoose.disconnect();
    process.exit(0);
  };

  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
}

boot().catch((err) => {
  log.error('Fatal boot error', { error: err.message, stack: err.stack });
  process.exit(1);
});
