/**
 * OAuth 2.1 discovery endpoints.
 *
 * Mounted at the app level (not under /oauth) because they live under
 * the well-known prefix per RFC 8414 / RFC 9728.
 *
 *   GET /.well-known/oauth-protected-resource   (RFC 9728)
 *   GET /.well-known/oauth-authorization-server (RFC 8414)
 *
 * Both return Cache-Control: no-store so any upstream proxy/CDN can't
 * pin a stale document for the hour-long edge cache window.
 */

const ISSUER = 'https://sentinel-ct.fun';
const RESOURCE = `${ISSUER}/mcp`;

function protectedResource(req, res) {
  res.set('Cache-Control', 'no-store');
  res.json({
    resource: RESOURCE,
    authorization_servers: [ISSUER],
    bearer_methods_supported: ['header'],
    resource_documentation: `${ISSUER}/docs`,
  });
}

function authorizationServer(req, res) {
  res.set('Cache-Control', 'no-store');
  res.json({
    issuer: ISSUER,
    authorization_endpoint: `${ISSUER}/oauth/authorize`,
    token_endpoint: `${ISSUER}/oauth/token`,
    registration_endpoint: `${ISSUER}/oauth/register`,
    revocation_endpoint: `${ISSUER}/oauth/revoke`,
    response_types_supported: ['code'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['none'], // public clients with PKCE
    scopes_supported: ['mcp'],
  });
}

module.exports = { protectedResource, authorizationServer, ISSUER, RESOURCE };
