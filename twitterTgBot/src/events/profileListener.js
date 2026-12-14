/**
 * Redis subscriber for events from Product 1's profile_checker:
 * - profile_change: name/bio/avatar changes
 * - account_suspended: suspension/deactivation
 * - pin_changed: pinned tweet changed
 */
const Redis = require('ioredis');
const config = require('../config');
const dispatcher = require('../alerts/dispatcher');
const log = require('../utils/logger')('ProfileListener');

const CHANNELS = [
  'twapi:profile_change',
  'twapi:account_suspended',
  'twapi:pin_changed',
];

let subscriber = null;

function subscribeAll() {
  for (const channel of CHANNELS) {
    subscriber.subscribe(channel, (err) => {
      if (err) {
        log.error('Failed to subscribe', { channel, error: err.message });
        return;
      }
      log.info('Subscribed to Redis channel', { channel });
    });
  }
}

function start() {
  try {
    subscriber = new Redis(config.REDIS_URL, {
      retryStrategy(times) {
        const delay = Math.min(times * 500, 30000);
        log.info('Redis subscriber reconnecting', { attempt: times, delay });
        return delay;
      },
      maxRetriesPerRequest: null,
    });

    subscribeAll();

    // Re-subscribe after reconnect (ioredis auto-reconnects but subscriptions may be lost)
    subscriber.on('ready', () => {
      log.info('Redis subscriber ready');
    });

    subscriber.on('message', (channel, message) => {
      try {
        const data = JSON.parse(message);

        if (channel === 'twapi:profile_change') {
          if (data.username && data.changes) {
            dispatcher.handleProfileChange(data).catch((err) => {
              log.error('Failed to handle profile change', { error: err.message, username: data.username });
            });
          }
        } else if (channel === 'twapi:account_suspended') {
          if (data.username) {
            dispatcher.handleSuspension(data).catch((err) => {
              log.error('Failed to handle suspension', { error: err.message, username: data.username });
            });
          }
        } else if (channel === 'twapi:pin_changed') {
          if (data.username) {
            dispatcher.handlePinChange(data).catch((err) => {
              log.error('Failed to handle pin change', { error: err.message, username: data.username });
            });
          }
        }
      } catch (err) {
        log.error('Failed to parse Redis message', { channel, error: err.message });
      }
    });

    subscriber.on('error', (err) => {
      log.error('Redis subscriber error', { error: err.message });
    });
  } catch (err) {
    log.error('Failed to start profile listener', { error: err.message });
  }
}

function stop() {
  if (subscriber) {
    for (const channel of CHANNELS) {
      subscriber.unsubscribe(channel);
    }
    subscriber.quit();
    subscriber = null;
  }
}

module.exports = { start, stop };
