const { WebSocketServer } = require('ws');
const ApiKey = require('../db/models/ApiKey');
const User = require('../db/models/User');
const { hashApiKey } = require('../utils/helpers');
const StreamService = require('../services/streamService');

/**
 * Set up WebSocket server for /v1/stream endpoint.
 */
function setupWebSocket(server, redisClient) {
  const wss = new WebSocketServer({ noServer: true });
  const streamService = new StreamService(redisClient);

  // Start Redis subscription
  streamService.start().catch(err => {
    console.error('[WS] Failed to start stream service:', err.message);
  });

  // Handle upgrade requests
  server.on('upgrade', async (request, socket, head) => {
    const url = new URL(request.url, `http://${request.headers.host}`);

    if (url.pathname !== '/v1/stream') {
      socket.destroy();
      return;
    }

    // Authenticate via query param
    const apiKey = url.searchParams.get('apiKey');
    if (!apiKey) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }

    try {
      const keyHash = hashApiKey(apiKey);
      let keyDoc = null;

      // 1. Check api_keys collection (hash first, then plaintext fallback)
      keyDoc = await ApiKey.findOne({ keyHash, isActive: true, isSuspended: false })
        || await ApiKey.findOne({ key: apiKey, isActive: true, isSuspended: false });

      if (keyDoc) {
        keyDoc = keyDoc.toObject ? keyDoc.toObject() : { ...keyDoc };
        keyDoc.authSource = 'api_keys';
      }

      // 2. Check users collection if not found in api_keys
      if (!keyDoc) {
        const userDoc = await User.findOne({ apiKeyHash: keyHash })
          || await User.findOne({ apiKey: apiKey });

        if (userDoc && userDoc.isActive && !userDoc.isSuspended) {
          keyDoc = {
            _id: userDoc._id,
            key: userDoc.apiKey,
            name: userDoc.name,
            ownerEmail: userDoc.email,
            plan: userDoc.plan || 'free',
            authSource: 'users',
          };
        }
      }

      if (!keyDoc) {
        socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
        socket.destroy();
        return;
      }

      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request, keyDoc);
      });
    } catch (err) {
      console.error('[WS] Auth error:', err.message);
      socket.destroy();
    }
  });

  wss.on('connection', (ws, request, keyDoc) => {
    console.log(`[WS] Client connected: ${keyDoc.name} (${keyDoc.plan})`);
    streamService.addClient(ws, keyDoc);

    ws.on('message', (data) => {
      try {
        const msg = JSON.parse(data);
        if (msg.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong' }));
        } else if (msg.type === 'subscribe' && Array.isArray(msg.usernames)) {
          streamService.subscribe(ws, msg.usernames);
        } else if (msg.type === 'unsubscribe' && Array.isArray(msg.usernames)) {
          streamService.unsubscribe(ws, msg.usernames);
        } else if (msg.action === 'settings') {
          streamService.updateSettings(ws, msg);
        }
      } catch {
        // Ignore invalid messages
      }
    });

    ws.on('close', () => {
      console.log(`[WS] Client disconnected: ${keyDoc.name}`);
    });

    // Send welcome message
    ws.send(JSON.stringify({
      event: 'connected',
      data: { message: 'Connected to SentinelCT stream', plan: keyDoc.plan },
    }));
  });

  return { wss, streamService };
}

module.exports = { setupWebSocket };
