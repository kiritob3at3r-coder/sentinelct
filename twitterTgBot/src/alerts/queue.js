const log = require('../utils/logger')('Queue');

/**
 * Simple rate-limited send queue.
 * Global: 30 messages/second.
 * Per-chat: 1 message/second for DMs, 20/minute for groups.
 */

const MAX_QUEUE_SIZE = 5000;
const CHAT_TRACK_TTL = 60 * 60 * 1000; // Clean per-chat timestamps after 1h

class AlertQueue {
  constructor() {
    this.queue = []; // { priority, user, text, opts, timestamp }
    this.processing = false;
    this.globalCounter = 0;
    this.globalWindowStart = Date.now();
    this.perChatLastSent = new Map(); // chatId → timestamp
  }

  enqueue(user, text, opts = {}, priority = 0) {
    const item = { priority, user, text, opts, timestamp: Date.now() };

    // Binary insert to maintain sorted order (higher priority first, then oldest first)
    let lo = 0, hi = this.queue.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      const cmp = item.priority - this.queue[mid].priority || this.queue[mid].timestamp - item.timestamp;
      if (cmp > 0) hi = mid; else lo = mid + 1;
    }
    this.queue.splice(lo, 0, item);

    // Trim if over limit — drop lowest priority (tail)
    if (this.queue.length > MAX_QUEUE_SIZE) {
      const removed = this.queue.length - MAX_QUEUE_SIZE;
      this.queue.length = MAX_QUEUE_SIZE;
      log.warn('Queue trimmed on enqueue', { removed });
    }

    this.processNext();
  }

  async processNext() {
    if (this.processing || this.queue.length === 0) return;
    this.processing = true;

    try {
      const item = this.queue.shift();
      if (!item) return;

      // Global rate limit: 30/sec
      const now = Date.now();
      if (now - this.globalWindowStart > 1000) {
        this.globalCounter = 0;
        this.globalWindowStart = now;
      }
      if (this.globalCounter >= 28) { // Leave margin
        await sleep(1000 - (now - this.globalWindowStart));
        this.globalCounter = 0;
        this.globalWindowStart = Date.now();
      }

      // Per-chat rate limit
      const chatId = item.user.targetChatId || item.user.telegramId;
      const lastSent = this.perChatLastSent.get(chatId) || 0;
      const minDelay = item.user.alertDestination === 'group' ? 3000 : 1000;
      const waited = now - lastSent;
      if (waited < minDelay) {
        await sleep(minDelay - waited);
      }

      const { sendAlert } = require('./sender');
      await sendAlert(item.user, item.text, item.opts);

      this.globalCounter++;
      this.perChatLastSent.set(chatId, Date.now());
    } catch (err) {
      log.error('Queue processing error', { error: err.message });
    } finally {
      this.processing = false;
      if (this.queue.length > 0) {
        setImmediate(() => this.processNext());
      }
    }
  }

  /**
   * Clean stale per-chat timestamps to prevent unbounded Map growth.
   */
  _cleanChatTimestamps() {
    const cutoff = Date.now() - CHAT_TRACK_TTL;
    for (const [chatId, ts] of this.perChatLastSent) {
      if (ts < cutoff) this.perChatLastSent.delete(chatId);
    }
  }

  get length() {
    return this.queue.length;
  }
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

let _queue = null;

function getQueue() {
  if (!_queue) {
    _queue = new AlertQueue();
    // Clean stale per-chat timestamps every 10 minutes
    setInterval(() => _queue._cleanChatTimestamps(), 10 * 60 * 1000);
  }
  return _queue;
}

module.exports = { getQueue, AlertQueue };
