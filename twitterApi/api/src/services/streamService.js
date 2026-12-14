const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');
const Redis = require('ioredis');
const config = require('../config');
const log = require('../utils/logger');
const { enrichTweet } = require('./enrichmentService');
const MonitorAccount = require('../db/models/MonitorAccount');
const ScrapeRequest = require('../db/models/ScrapeRequest');
const ApiKey = require('../db/models/ApiKey');
const User = require('../db/models/User');

const REDIS_PREFIX = config.REDIS_PREFIX || 'twapi:';

/**
 * Manages WebSocket subscriptions and Redis pub/sub for real-time streaming.
 * Enriches tweets with crypto intelligence before broadcasting.
 * Tracks subscribers in MongoDB for cluster-wide visibility.
 */
class StreamService {
  constructor(redisClient) {
    this.redisClient = redisClient;
    this.subscriber = null;
    this.clients = new Map(); // ws -> { connectionId, apiKeyId, plan, subscriptions: Set<username> }
  }

  async start() {
    // Create a dedicated subscriber connection (ioredis requires separate connection for subscriptions)
    const redisUrl = config.REDIS_URL || 'redis://localhost:6379';
    this.subscriber = new Redis(redisUrl, {
      maxRetriesPerRequest: null,
      retryStrategy(times) {
        if (times > 10) return null;
        return Math.min(times * 200, 5000);
      },
    });

    const channels = [
      `${config.REDIS_PREFIX}new_tweet`,
      `${config.REDIS_PREFIX}deleted_tweet`,
      `${config.REDIS_PREFIX}profile_change`,
    ];

    this.subscriber.on('message', (channel, message) => {
      this._handleMessage(channel, message);
    });

    for (const channel of channels) {
      await this.subscriber.subscribe(channel);
    }
  }

  addClient(ws, apiKeyDoc) {
    const apiKeyId = apiKeyDoc._id.toString();
    const connectionId = crypto.randomBytes(12).toString('hex');
    const clientInfo = {
      connectionId,
      apiKeyId,
      plan: apiKeyDoc.plan,
      authSource: apiKeyDoc.authSource || 'api_keys',
      subscriptions: new Set(),
      ocrEnabled: false,
      subscribeTimer: null,
    };

    // Initialize Redis credit key if it doesn't exist (fixes stream-only clients)
    this._initRedisCredits(clientInfo).catch(err => {
      log.error('[Stream] Failed to init Redis credits', { apiKeyId, error: err.message });
    });

    // Require at least one subscription within 30 seconds
    clientInfo.subscribeTimer = setTimeout(() => {
      if (clientInfo.subscriptions.size === 0) {
        try {
          ws.send(JSON.stringify({
            event: 'error',
            data: { code: 'NO_SUBSCRIPTIONS', message: 'No subscriptions set. Send a subscribe message within 30 seconds of connecting.' },
          }));
          ws.close(4001, 'No subscriptions');
        } catch {}
      }
    }, 30000);

    this.clients.set(ws, clientInfo);

    // Subscriber tracking happens in subscribe() — not here, since no subscriptions exist yet

    ws.on('close', () => {
      if (clientInfo.subscribeTimer) clearTimeout(clientInfo.subscribeTimer);
      const subscribedUsernames = [...clientInfo.subscriptions];
      this.clients.delete(ws);
      if (subscribedUsernames.length > 0) {
        this._removeSubscriber(connectionId, subscribedUsernames).catch(() => {});
      }
    });
  }

  removeClient(ws) {
    const info = this.clients.get(ws);
    this.clients.delete(ws);
    if (info && info.subscriptions.size > 0) {
      this._removeSubscriber(info.connectionId, [...info.subscriptions]).catch(() => {});
    }
  }

  /**
   * Subscribe a client to specific usernames. Only matching tweets will be sent.
   * Tracks subscriber per-account in MongoDB (not globally).
   */
  subscribe(ws, usernames) {
    const info = this.clients.get(ws);
    if (!info) return;
    const newUsernames = [];
    for (const u of usernames) {
      const lower = u.toLowerCase();
      if (!info.subscriptions.has(lower)) {
        info.subscriptions.add(lower);
        newUsernames.push(lower);
      }
    }
    if (info.subscribeTimer) {
      clearTimeout(info.subscribeTimer);
      info.subscribeTimer = null;
    }
    ws.send(JSON.stringify({
      event: 'subscribed',
      data: { usernames, total: info.subscriptions.size },
    }));
    // Track in MongoDB only for newly subscribed accounts
    if (newUsernames.length > 0) {
      this._addSubscriber(info.connectionId, info.apiKeyId, newUsernames).catch(() => {});
    }
  }

  /**
   * Unsubscribe a client from specific usernames. If subscriptions becomes empty,
   * close the connection — at least one subscription is required.
   */
  unsubscribe(ws, usernames) {
    const info = this.clients.get(ws);
    if (!info) return;
    const removedUsernames = [];
    for (const u of usernames) {
      const lower = u.toLowerCase();
      if (info.subscriptions.has(lower)) {
        info.subscriptions.delete(lower);
        removedUsernames.push(lower);
      }
    }
    ws.send(JSON.stringify({
      event: 'unsubscribed',
      data: { usernames, total: info.subscriptions.size },
    }));
    // Track removal in MongoDB
    if (removedUsernames.length > 0) {
      this._removeSubscriber(info.connectionId, removedUsernames).catch(() => {});
    }
    // Close if no subscriptions remain
    if (info.subscriptions.size === 0) {
      try {
        ws.send(JSON.stringify({
          event: 'error',
          data: { code: 'NO_SUBSCRIPTIONS', message: 'All subscriptions removed. At least one subscription is required.' },
        }));
        ws.close(4001, 'No subscriptions');
      } catch {}
    }
  }

  /**
   * Update per-connection settings (e.g. OCR toggle).
   */
  updateSettings(ws, settings) {
    const info = this.clients.get(ws);
    if (!info) return;
    if ('ocr' in settings) {
      info.ocrEnabled = !!settings.ocr;
    }
    ws.send(JSON.stringify({
      event: 'settings_updated',
      data: { ocrEnabled: info.ocrEnabled },
    }));
  }

  /**
   * Strip OCR-derived data from enriched tweet for clients with OCR disabled.
   */
  _stripOcrData(data) {
    if (!data || !data.crypto) return data;
    return {
      ...data,
      crypto: {
        ...data.crypto,
        ocrText: null,
        contracts: (data.crypto.contracts || []).filter(c => c.source !== 'image_ocr'),
      },
    };
  }

  /**
   * Check if a tweet/event matches a client's subscription filter.
   * Empty subscriptions = no match (subscriptions are required).
   */
  _matchesSubscription(clientInfo, data) {
    if (clientInfo.subscriptions.size === 0) return false;
    const author = (data.authorUsername || data.username || '').toLowerCase();
    return author ? clientInfo.subscriptions.has(author) : false;
  }

  /**
   * Initialize Redis credit key from MongoDB if it doesn't exist yet.
   * Fixes stream-only clients that never made a REST call.
   */
  async _initRedisCredits(clientInfo) {
    const redisKey = `${REDIS_PREFIX}credits:${clientInfo.apiKeyId}`;
    const existing = await this.redisClient.get(redisKey);
    if (existing !== null) return; // already initialized

    let credits = 0;
    if (clientInfo.authSource === 'users') {
      const user = await User.findById(clientInfo.apiKeyId).select('credits').lean();
      credits = user ? (user.credits || 0) : 0;
    } else {
      const apiKey = await ApiKey.findById(clientInfo.apiKeyId).select('credits').lean();
      credits = apiKey ? (apiKey.credits || 0) : 0;
    }
    // SET NX so we don't overwrite if another process initialized it between our GET and SET
    await this.redisClient.set(redisKey, credits.toString(), 'NX');
    log.info('[Stream] Initialized Redis credits', { apiKeyId: clientInfo.apiKeyId, credits });
  }

  /**
   * Deduct stream credits for a pushed tweet. Returns false if insufficient.
   */
  async _deductStreamCredit(clientInfo) {
    const creditCost = config.CREDITS.tweet;
    const redisKey = `${REDIS_PREFIX}credits:${clientInfo.apiKeyId}`;
    try {
      const current = await this.redisClient.get(redisKey);
      if (current !== null && parseInt(current, 10) <= 0) return false;
      await this.redisClient.incrby(redisKey, -creditCost);
      // Decrement in the correct MongoDB collection based on auth source
      if (clientInfo.authSource === 'users') {
        User.updateOne(
          { _id: clientInfo.apiKeyId },
          { $inc: { credits: -creditCost } },
        ).catch(err => {
          log.error('[Stream] Failed to deduct User credits in MongoDB', { apiKeyId: clientInfo.apiKeyId, error: err.message });
        });
      } else {
        ApiKey.updateOne(
          { _id: clientInfo.apiKeyId },
          { $inc: { credits: -creditCost } },
        ).catch(err => {
          log.error('[Stream] Failed to deduct ApiKey credits in MongoDB', { apiKeyId: clientInfo.apiKeyId, error: err.message });
        });
      }
      return true;
    } catch {
      return true; // fail open — don't block stream on Redis errors
    }
  }

  /**
   * Add subscriber to specific monitor accounts (called on subscribe).
   * Uses connectionId for correct parallel connection handling.
   * Auto-creates monitor_accounts and ScrapeRequests for unknown usernames.
   */
  async _addSubscriber(connectionId, apiKeyId, usernames) {
    try {
      // Add this connection as a subscriber to only the specified accounts
      await MonitorAccount.updateMany(
        { username: { $in: usernames }, isActive: true },
        { $addToSet: { subscribers: { connectionId, apiKeyId } } },
      );
      // Recompute subscriberCount from array length (prevents count drift)
      await MonitorAccount.updateMany(
        { username: { $in: usernames }, isActive: true },
        [{ $set: { subscriberCount: { $size: { $ifNull: ['$subscribers', []] } } } }],
      );
      // Cancel any pending grace periods for these accounts
      for (const username of usernames) {
        const graceKey = `${REDIS_PREFIX}grace:${username}`;
        await this.redisClient.del(graceKey);
      }

      // Detect usernames NOT in monitor_accounts and auto-create them
      const existing = await MonitorAccount.find(
        { username: { $in: usernames }, isActive: true },
      ).select('username').lean();
      const existingSet = new Set(existing.map(a => a.username));
      const missing = usernames.filter(u => !existingSet.has(u));

      if (missing.length > 0) {
        for (const username of missing) {
          // Check if there's already a pending monitor_add request for this username
          const pendingReq = await ScrapeRequest.findOne({
            type: 'monitor_add',
            'params.username': username,
            status: { $in: ['pending', 'processing'] },
          });
          if (pendingReq) {
            log.info(`[Stream] monitor_add already pending for @${username}, skipping`);
            continue;
          }

          // Also check for inactive accounts (previously removed) — reactivate via scraper
          const inactive = await MonitorAccount.findOne({ username, isActive: false });
          if (inactive) {
            // Reactivate: set isActive, add subscriber, let scraper re-add to list
            await MonitorAccount.updateOne(
              { username },
              {
                $set: { isActive: true, source: inactive.source === 'admin' ? 'admin' : 'stream' },
                $addToSet: { subscribers: { connectionId, apiKeyId } },
              },
            );
            await MonitorAccount.updateOne(
              { username },
              [{ $set: { subscriberCount: { $size: { $ifNull: ['$subscribers', []] } } } }],
            );
          }

          // Create monitor_add ScrapeRequest for the Python scraper to handle
          const requestId = uuidv4();
          await ScrapeRequest.create({
            requestId,
            type: 'monitor_add',
            params: { username, source: 'stream' },
            status: 'pending',
            expiresAt: new Date(Date.now() + 600000), // 10 min expiry
          });
          log.info(`[Stream] Created monitor_add request for @${username} (source: stream)`);
        }
      }
    } catch (err) {
      log.error('[Stream] Failed to add subscriber', { error: err.message });
    }
  }

  /**
   * Remove subscriber from specific monitor accounts (called on unsubscribe/disconnect).
   * Checks for orphaned stream-sourced accounts and schedules cleanup.
   */
  async _removeSubscriber(connectionId, usernames) {
    try {
      // Remove this connection's subscriber entry from the specified accounts
      await MonitorAccount.updateMany(
        { username: { $in: usernames } },
        { $pull: { subscribers: { connectionId } } },
      );
      // Recompute subscriberCount from array length
      await MonitorAccount.updateMany(
        { username: { $in: usernames } },
        [{ $set: { subscriberCount: { $size: { $ifNull: ['$subscribers', []] } } } }],
      );

      // Check for orphaned stream-sourced accounts (0 subscribers)
      const orphaned = await MonitorAccount.find({
        username: { $in: usernames },
        isActive: true,
        source: 'stream',
        subscriberCount: 0,
      }).select('_id username').lean();

      if (orphaned.length > 0) {
        for (const account of orphaned) {
          const graceKey = `${REDIS_PREFIX}grace:${account.username}`;
          await this.redisClient.set(graceKey, '1', 'EX', 300, 'NX');
        }
        setTimeout(() => {
          this._cleanupOrphanedAccounts(orphaned.map(a => a.username)).catch(() => {});
        }, 5 * 60 * 1000 + 5000);
      }
    } catch (err) {
      log.error('[Stream] Failed to remove subscriber', { error: err.message });
    }
  }

  /**
   * After grace period, check if stream-sourced accounts still have 0 subscribers.
   * If so, request proper removal via the scraper (removes from Twitter List + marks inactive).
   */
  async _cleanupOrphanedAccounts(usernames) {
    try {
      for (const username of usernames) {
        const graceKey = `${REDIS_PREFIX}grace:${username}`;
        const stillPending = await this.redisClient.get(graceKey);
        if (!stillPending) continue; // grace was cancelled (someone resubscribed)

        const account = await MonitorAccount.findOne({
          username,
          isActive: true,
          source: 'stream',
          subscriberCount: 0,
        });

        if (account) {
          // Create a monitor_remove scrape request so the Python scraper
          // properly removes the account from the Twitter List via GraphQL
          const requestId = uuidv4();
          await ScrapeRequest.create({
            requestId,
            type: 'monitor_remove',
            params: { username },
            status: 'pending',
            expiresAt: new Date(Date.now() + 300000),
          });
          log.info(`[Stream] Requested removal of orphaned stream account: @${username}`);
        }

        await this.redisClient.del(graceKey);
      }
    } catch (err) {
      log.error('[Stream] Failed to cleanup orphaned accounts', { error: err.message });
    }
  }

  async _handleMessage(channel, message) {
    let data;
    try {
      data = JSON.parse(message);
    } catch {
      return;
    }

    let event;
    if (channel.endsWith('new_tweet')) event = 'new_tweet';
    else if (channel.endsWith('deleted_tweet')) event = 'deleted_tweet';
    else if (channel.endsWith('profile_change')) event = 'profile_change';
    else return;

    // Skip processing if no clients connected (most workers in cluster)
    if (this.clients.size === 0) return;

    const author = (data.authorUsername || data.username || '').toLowerCase();
    // Enrich asynchronously — don't block the push
    // The scraper's crypto worker handles contract detection separately
    if (event === 'new_tweet') {
      this._enrichWithCache(data).then(enriched => {
        // If enrichment found contracts, push updated data
        if (enriched?.crypto?.hasContract && enriched.crypto.contracts?.length > 0) {
          const contractPayload = JSON.stringify({ event: 'contract_detected', data: enriched });
          for (const [ws, clientInfo] of this.clients) {
            try {
              if (ws.readyState !== 1) continue;
              if (!this._matchesSubscription(clientInfo, enriched)) continue;
              ws.send(contractPayload);
            } catch {}
          }
        }
      }).catch(() => {});
    }

    // Lazily compute payloads to avoid duplicate JSON.stringify
    let fullPayload = null;
    let noOcrPayload = null;

    for (const [ws, clientInfo] of this.clients) {
      try {
        if (ws.readyState !== 1) continue;

        // Check subscription filter
        if (!this._matchesSubscription(clientInfo, data)) continue;

        // Deduct credits for new_tweet pushes
        if (event === 'new_tweet') {
          const hasCredit = await this._deductStreamCredit(clientInfo);
          if (!hasCredit) continue;
        }

        // Strip OCR data for clients with OCR disabled
        if (event === 'new_tweet' && !clientInfo.ocrEnabled) {
          if (!noOcrPayload) noOcrPayload = JSON.stringify({ event, data: this._stripOcrData(data) });
          ws.send(noOcrPayload);
        } else {
          if (!fullPayload) fullPayload = JSON.stringify({ event, data });
          ws.send(fullPayload);
        }
      } catch (err) {
        log.error('[Stream] Error pushing to client', { error: err.message });
        this.clients.delete(ws);
      }
    }
  }

  /**
   * Enrich tweet data with crypto intelligence, using Redis cache to prevent
   * duplicate work across cluster workers.
   *
   * Uses SET NX EX pattern: first worker to claim the lock enriches,
   * others wait briefly then read the cached result.
   */
  async _enrichWithCache(data) {
    const tweetId = data.tweetId || data.id;
    if (!tweetId) {
      return this._enrichWithTimeout(data);
    }

    const cacheKey = `${REDIS_PREFIX}enriched:${tweetId}`;
    const lockKey = `${REDIS_PREFIX}enriching:${tweetId}`;

    try {
      // Check if already enriched by another worker
      const cached = await this.redisClient.get(cacheKey);
      if (cached) {
        return JSON.parse(cached);
      }

      // Try to acquire enrichment lock (NX = set-if-not-exists, EX = 10s expiry)
      const acquired = await this.redisClient.set(lockKey, process.pid.toString(), 'EX', 10, 'NX');

      if (acquired) {
        // We own the lock — enrich the tweet
        const enriched = await this._enrichWithTimeout(data);

        // Cache result for 60s
        await this.redisClient.set(cacheKey, JSON.stringify(enriched), 'EX', 60);
        await this.redisClient.del(lockKey);

        return enriched;
      }

      // Another worker is enriching — wait briefly, then check cache
      await new Promise(r => setTimeout(r, 500));
      const result = await this.redisClient.get(cacheKey);
      if (result) {
        return JSON.parse(result);
      }

      // Still not cached — wait a bit more
      await new Promise(r => setTimeout(r, 1000));
      const result2 = await this.redisClient.get(cacheKey);
      if (result2) {
        return JSON.parse(result2);
      }

      // Give up waiting — push un-enriched
      return { ...data, crypto: null };
    } catch (err) {
      log.error('[Stream] Enrichment cache error', { error: err.message });
      return { ...data, crypto: null };
    }
  }

  /**
   * Run enrichment with a 5-second timeout.
   * If enrichment takes too long, return the tweet with crypto: null.
   */
  async _enrichWithTimeout(data) {
    try {
      const result = await Promise.race([
        enrichTweet(data, this.redisClient),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('enrichment_timeout')), 5000),
        ),
      ]);
      return result;
    } catch {
      return { ...data, crypto: null };
    }
  }

  async stop() {
    if (this.subscriber) {
      try { await this.subscriber.unsubscribe(); } catch {}
      try { this.subscriber.disconnect(); } catch {}
      this.subscriber = null;
    }
    for (const [ws] of this.clients) {
      try { ws.close(1001, 'Server shutting down'); } catch {}
    }
    this.clients.clear();
  }
}

module.exports = StreamService;
