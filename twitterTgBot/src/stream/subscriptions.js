const TgTrackedAccount = require('../models/TgTrackedAccount');
const log = require('../utils/logger')('Subscriptions');

/**
 * Manages the mapping of twitterUsername → Set<telegramUserId>.
 * Controls what the WebSocket subscribes to via reference counting.
 */

let _instance = null;

class StreamSubscriptionManager {
  constructor() {
    // twitterUsername → Set<telegramUserId>
    this.subscriptions = new Map();
    this._onSubscribe = null;
    this._onUnsubscribe = null;
    this._onBulkSubscribe = null;
    this._onBulkUnsubscribe = null;
  }

  /**
   * Set callbacks for when a username needs subscribing/unsubscribing on the stream.
   */
  setCallbacks({ onSubscribe, onUnsubscribe, onBulkSubscribe, onBulkUnsubscribe }) {
    this._onSubscribe = onSubscribe;
    this._onUnsubscribe = onUnsubscribe;
    this._onBulkSubscribe = onBulkSubscribe || null;
    this._onBulkUnsubscribe = onBulkUnsubscribe || null;
  }

  /**
   * Load all active subscriptions from DB on startup.
   */
  async loadFromDb() {
    const accounts = await TgTrackedAccount.find({ isActive: true });
    const usernames = new Set();

    for (const acc of accounts) {
      const u = acc.twitterUsername;
      if (!this.subscriptions.has(u)) {
        this.subscriptions.set(u, new Set());
      }
      this.subscriptions.get(u).add(acc.telegramUserId);
      usernames.add(u);
    }

    log.info('Loaded subscriptions from DB', {
      usernames: usernames.size,
      totalLinks: accounts.length,
    });

    return [...usernames];
  }

  /**
   * Called when a user adds a tracked account.
   */
  userAdded(telegramUserId, twitterUsername) {
    const u = twitterUsername.toLowerCase();
    const isNew = !this.subscriptions.has(u) || this.subscriptions.get(u).size === 0;

    if (!this.subscriptions.has(u)) {
      this.subscriptions.set(u, new Set());
    }
    this.subscriptions.get(u).add(telegramUserId);

    if (isNew) {
      if (this._onSubscribe) this._onSubscribe(u);
    }
  }

  /**
   * Called when a user removes a tracked account.
   */
  userRemoved(telegramUserId, twitterUsername) {
    const u = twitterUsername.toLowerCase();
    const subs = this.subscriptions.get(u);
    if (!subs) return;

    subs.delete(telegramUserId);

    if (subs.size === 0) {
      this.subscriptions.delete(u);
      if (this._onUnsubscribe) {
        this._onUnsubscribe(u);
      }
    }
  }

  /**
   * Bulk remove a user from all their tracked accounts.
   * Collects usernames that need WebSocket unsubscribe and sends them batched.
   */
  bulkUserRemoved(telegramUserId, twitterUsernames) {
    const toUnsubscribe = [];

    for (const username of twitterUsernames) {
      const u = username.toLowerCase();
      const subs = this.subscriptions.get(u);
      if (!subs) continue;

      subs.delete(telegramUserId);

      if (subs.size === 0) {
        this.subscriptions.delete(u);
        toUnsubscribe.push(u);
      }
    }

    // Batch unsubscribe via callback
    if (toUnsubscribe.length > 0 && this._onBulkUnsubscribe) {
      this._onBulkUnsubscribe(toUnsubscribe);
    }

    return toUnsubscribe.length;
  }

  /**
   * Bulk add a user back to all their tracked accounts.
   * Collects usernames that need WebSocket subscribe and sends them batched.
   */
  bulkUserAdded(telegramUserId, twitterUsernames) {
    const toSubscribe = [];

    for (const username of twitterUsernames) {
      const u = username.toLowerCase();
      const isNew = !this.subscriptions.has(u) || this.subscriptions.get(u).size === 0;

      if (!this.subscriptions.has(u)) {
        this.subscriptions.set(u, new Set());
      }
      this.subscriptions.get(u).add(telegramUserId);

      if (isNew) {
        toSubscribe.push(u);
      }
    }

    // Batch subscribe via callback
    if (toSubscribe.length > 0 && this._onBulkSubscribe) {
      this._onBulkSubscribe(toSubscribe);
    }

    return toSubscribe.length;
  }


  /**
   * Add system-level subscriptions (e.g., narrative pump monitored accounts).
   * Uses sentinel ID 0 so they're never returned as real user subscribers.
   * These usernames persist in the subscription map and won't be unsubscribed
   * unless explicitly removed.
   */
  addSystemSubscriptions(usernames) {
    const toSubscribe = [];

    for (const username of usernames) {
      const u = username.toLowerCase();
      const isNew = !this.subscriptions.has(u) || this.subscriptions.get(u).size === 0;

      if (!this.subscriptions.has(u)) {
        this.subscriptions.set(u, new Set());
      }
      this.subscriptions.get(u).add(0); // 0 = system sentinel ID

      if (isNew) {
        toSubscribe.push(u);
      }
    }

    if (toSubscribe.length > 0 && this._onBulkSubscribe) {
      this._onBulkSubscribe(toSubscribe);
    }

    log.info('System subscriptions added', {
      total: usernames.length,
      newSubscribes: toSubscribe.length,
    });
  }

  /**
   * Get all telegram user IDs tracking a given twitter username.
   * Excludes system sentinel ID (0).
   */
  getSubscribers(twitterUsername) {
    const u = twitterUsername.toLowerCase();
    const subs = this.subscriptions.get(u);
    if (!subs) return new Set();
    // Filter out system sentinel ID
    const filtered = new Set();
    for (const id of subs) {
      if (id !== 0) filtered.add(id);
    }
    return filtered;
  }

  /**
   * Check if a username is subscribed (including system subscriptions).
   */
  isSubscribed(twitterUsername) {
    const u = twitterUsername.toLowerCase();
    return this.subscriptions.has(u) && this.subscriptions.get(u).size > 0;
  }

  /**
   * Get all currently tracked twitter usernames.
   */
  getAllUsernames() {
    return [...this.subscriptions.keys()];
  }
}

function getStreamManager() {
  return _instance;
}

function createStreamManager() {
  _instance = new StreamSubscriptionManager();
  return _instance;
}

module.exports = { StreamSubscriptionManager, getStreamManager, createStreamManager };
