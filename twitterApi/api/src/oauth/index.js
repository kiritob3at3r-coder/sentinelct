/**
 * OAuth 2.1 Express router.
 *
 * Mounted at /oauth in src/index.js. The well-known discovery handlers
 * (`oauth-protected-resource`, `oauth-authorization-server`) are mounted
 * at the app level since they live under /.well-known.
 *
 *   GET  /oauth/register          — human-readable docs
 *   POST /oauth/register          — RFC 7591 DCR (public)
 *   POST /oauth/authorize/complete — finalises consent (jwtAuth)
 *   POST /oauth/token             — token exchange (public)
 *   POST /oauth/revoke            — token revocation (public)
 *
 * Note: GET /oauth/authorize is served by the Next.js frontend (consent
 * UI). Nginx routes the exact path /oauth/authorize to port 3100 and
 * the rest of /oauth/* to port 3200.
 */

const express = require('express');
const { jwtAuth } = require('../routes/auth');
const {
  dynamicClientRegistration,
  registrationDocs,
  completeAuthorize,
  tokenEndpoint,
  revokeEndpoint,
} = require('./handlers');

function createOAuthRouter() {
  const router = express.Router();

  // Accept both JSON and form-encoded bodies (RFC 6749 token endpoint
  // historically uses application/x-www-form-urlencoded). express.json()
  // is already global; add a urlencoded parser scoped to this router.
  router.use(express.urlencoded({ extended: false, limit: '10kb' }));

  router.get('/register', registrationDocs);
  router.post('/register', dynamicClientRegistration);
  router.post('/authorize/complete', jwtAuth, completeAuthorize);
  router.post('/token', tokenEndpoint);
  router.post('/revoke', revokeEndpoint);

  return router;
}

module.exports = { createOAuthRouter };
