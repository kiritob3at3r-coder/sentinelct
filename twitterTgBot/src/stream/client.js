const WebSocket = require('ws');
const config = require('../config');
const log = require('../utils/logger')('StreamClient');

let _ws = null;
let _reconnectTimer = null;
let _pingInterval = null;
let _reconnectDelay = 1000;
const MAX_RECONNECT_DELAY = 60000;
const PING_INTERVAL = 30000; // 30s keepalive

let _onTweet = null;
let _onDeleted = null;
let _onContract = null;
let _pendingSubscribes = new Set();
let _activeUsernames = new Set();
let _initialized = false;

function setHandlers({ onTweet, onDeleted, onContract }) {
  _onTweet = onTweet;
  _onDeleted = onDeleted;
  _onContract = onContract;
}

function connect(usernames = []) {
  _initialized = true;
  _activeUsernames = new Set(usernames);

  if (!config.INTERNAL_API_KEY || config.INTERNAL_API_KEY.includes('placeholder')) {
    log.warn('No INTERNAL_API_KEY configured — stream disabled');
    return;
  }

  // Don't connect if there are no usernames to track
  if (_activeUsernames.size === 0 && _pendingSubscribes.size === 0) {
    log.info('No usernames to track — stream will connect when accounts are added');
    return;
  }

  _doConnect();
}

function _doConnect() {
  if (_ws && (_ws.readyState === WebSocket.OPEN || _ws.readyState === WebSocket.CONNECTING)) {
    return; // Already connected or connecting
  }

  const url = `${config.STREAM_URL}?apiKey=${config.INTERNAL_API_KEY}`;
  log.info('Connecting to stream', { url: config.STREAM_URL });

  _ws = new WebSocket(url);

  _ws.on('open', () => {
    log.info('Stream connected');
    _reconnectDelay = 1000;

    // OCR handled locally by the bot — keep API OCR disabled
    _ws.send(JSON.stringify({ action: 'settings', ocr: false }));

    // Subscribe in batches of 50, 100ms apart to avoid flooding
    const allUsernames = [...new Set([..._activeUsernames, ..._pendingSubscribes])];
    // Merge pending into active and clear
    for (const u of _pendingSubscribes) _activeUsernames.add(u);
    _pendingSubscribes.clear();

    if (allUsernames.length > 0) {
      _subscribeBatched(allUsernames);
    }

    // Start ping keepalive
    _startPing();
  });

  _ws.on('message', (data) => {
    try {
      const msg = JSON.parse(data.toString());
      if (msg.type === 'pong') return; // keepalive response
      if (msg.event === 'settings_updated') return; // settings ack
      if (msg.event === 'new_tweet' && _onTweet) {
        _onTweet(msg.data);
      } else if (msg.event === 'deleted_tweet' && _onDeleted) {
        _onDeleted(msg.data);
      } else if (msg.event === 'contract_detected' && _onContract) {
        _onContract(msg.data);
      }
    } catch (err) {
      log.error('Failed to parse stream message', { error: err.message });
    }
  });

  _ws.on('close', (code) => {
    _ws = null;
    _stopPing();
    // Only reconnect if we have usernames to track
    const totalUsernames = _activeUsernames.size + _pendingSubscribes.size;
    if (totalUsernames > 0) {
      log.warn('Stream disconnected, will reconnect', { code, usernames: totalUsernames });
      _scheduleReconnect();
    } else {
      log.info('Stream disconnected (no active subscriptions)', { code });
    }
  });

  _ws.on('error', (err) => {
    log.error('Stream error', { error: err.message });
  });
}

const SUBSCRIBE_BATCH_SIZE = 50;
const SUBSCRIBE_BATCH_DELAY = 100; // ms between batches

function _subscribeBatched(usernames) {
  _sendBatched('subscribe', usernames);
}

function _startPing() {
  _stopPing();
  _pingInterval = setInterval(() => {
    if (_ws && _ws.readyState === WebSocket.OPEN) {
      _ws.send(JSON.stringify({ type: 'ping' }));
    }
  }, PING_INTERVAL);
}

function _stopPing() {
  if (_pingInterval) {
    clearInterval(_pingInterval);
    _pingInterval = null;
  }
}

function _scheduleReconnect() {
  if (_reconnectTimer) return;
  log.info(`Reconnecting in ${_reconnectDelay}ms`);
  _reconnectTimer = setTimeout(() => {
    _reconnectTimer = null;
    _reconnectDelay = Math.min(_reconnectDelay * 2, MAX_RECONNECT_DELAY);
    _doConnect();
  }, _reconnectDelay);
}

function subscribeUsername(username) {
  _activeUsernames.add(username);

  if (_ws && _ws.readyState === WebSocket.OPEN) {
    _ws.send(JSON.stringify({ type: 'subscribe', usernames: [username] }));
  } else {
    _pendingSubscribes.add(username);
    // If not connected yet, connect now (lazy connect)
    if (_initialized && !_ws && !_reconnectTimer) {
      _doConnect();
    }
  }
}

function unsubscribeUsername(username) {
  _activeUsernames.delete(username);
  _pendingSubscribes.delete(username);

  if (_ws && _ws.readyState === WebSocket.OPEN) {
    _ws.send(JSON.stringify({ type: 'unsubscribe', usernames: [username] }));
  }

  // If no more usernames, disconnect cleanly
  if (_activeUsernames.size === 0 && _pendingSubscribes.size === 0) {
    disconnect();
  }
}

/**
 * Bulk subscribe — batches of 50, 100ms apart.
 */
function bulkSubscribe(usernames) {
  if (!usernames.length) return;
  for (const u of usernames) _activeUsernames.add(u);

  if (_ws && _ws.readyState === WebSocket.OPEN) {
    _sendBatched('subscribe', usernames);
  } else {
    for (const u of usernames) _pendingSubscribes.add(u);
    if (_initialized && !_ws && !_reconnectTimer) {
      _doConnect();
    }
  }
}

/**
 * Bulk unsubscribe — batches of 50, 100ms apart.
 */
function bulkUnsubscribe(usernames) {
  if (!usernames.length) return;
  for (const u of usernames) {
    _activeUsernames.delete(u);
    _pendingSubscribes.delete(u);
  }

  if (_ws && _ws.readyState === WebSocket.OPEN) {
    _sendBatched('unsubscribe', usernames);
  }

  if (_activeUsernames.size === 0 && _pendingSubscribes.size === 0) {
    disconnect();
  }
}

function _sendBatched(action, usernames) {
  const label = action === 'subscribe' ? 'Subscribing' : 'Unsubscribing';
  log.info(`${label} (batched)`, { total: usernames.length, batchSize: SUBSCRIBE_BATCH_SIZE });

  for (let i = 0; i < usernames.length; i += SUBSCRIBE_BATCH_SIZE) {
    const batch = usernames.slice(i, i + SUBSCRIBE_BATCH_SIZE);
    const delay = (i / SUBSCRIBE_BATCH_SIZE) * SUBSCRIBE_BATCH_DELAY;

    if (delay === 0) {
      if (_ws && _ws.readyState === WebSocket.OPEN) {
        _ws.send(JSON.stringify({ type: action, usernames: batch }));
      }
    } else {
      setTimeout(() => {
        if (_ws && _ws.readyState === WebSocket.OPEN) {
          _ws.send(JSON.stringify({ type: action, usernames: batch }));
        }
      }, delay);
    }
  }
}

function disconnect() {
  _stopPing();
  if (_reconnectTimer) {
    clearTimeout(_reconnectTimer);
    _reconnectTimer = null;
  }
  if (_ws) {
    _ws.removeAllListeners();
    _ws.close();
    _ws = null;
  }
}

function isConnected() {
  return _ws && _ws.readyState === WebSocket.OPEN;
}

module.exports = { connect, disconnect, setHandlers, subscribeUsername, unsubscribeUsername, bulkSubscribe, bulkUnsubscribe, isConnected };
