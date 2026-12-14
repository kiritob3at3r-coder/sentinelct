const mongoose = require('mongoose');

/**
 * OAuth 2.1 Dynamic Client Registration record (RFC 7591).
 *
 * Public clients only — no client_secret. PKCE is required at the
 * authorization endpoint, so this record stores nothing sensitive.
 *
 * The same client_id is also mirrored in Redis under
 * `twapi:oauth:client:<client_id>` for fast hot-path lookup. This
 * Mongo collection is the durable backup so client IDs survive
 * Redis restarts.
 */
const oauthClientSchema = new mongoose.Schema({
  clientId: { type: String, unique: true, index: true, required: true },
  clientName: { type: String, default: '' },
  redirectUris: { type: [String], default: [] },
  createdAt: { type: Date, default: Date.now },
  lastSeenAt: { type: Date },
});

module.exports = mongoose.model('OAuthClient', oauthClientSchema, 'oauth_clients');
