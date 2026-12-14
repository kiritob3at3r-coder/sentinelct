/**
 * Internal v1 client.
 *
 * Single function used by every MCP tool to call the matching /v1/* endpoint
 * over loopback. By going through HTTP we automatically reuse the entire v1
 * middleware chain (apiKeyAuth, rateLimit, creditCheck, abuseDetector,
 * burstLimiter, validateParams, usageTracker) without having to mirror it.
 */

const DEFAULT_BASE_URL = `http://127.0.0.1:${process.env.API_PORT || '3200'}`;

async function callV1(path, params, ctx) {
  const baseUrl = (ctx && ctx.baseUrl) || DEFAULT_BASE_URL;
  const url = new URL(path, baseUrl);

  if (params && typeof params === 'object') {
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== '') {
        url.searchParams.set(k, String(v));
      }
    }
  }

  const headers = {
    'X-API-Key': ctx.apiKey,
    Accept: 'application/json',
  };
  if (ctx.requestId) headers['X-MCP-Request-Id'] = ctx.requestId;

  let res;
  try {
    res = await fetch(url, {
      method: 'GET',
      headers,
      signal: AbortSignal.timeout(15000),
    });
  } catch (err) {
    return {
      status: 503,
      body: {
        status: 'error',
        error: {
          code: 'UPSTREAM_UNREACHABLE',
          message: err && err.name === 'TimeoutError'
            ? 'Upstream /v1 call timed out after 15s'
            : `Upstream /v1 call failed: ${err.message || err}`,
        },
      },
    };
  }

  let body = null;
  try {
    body = await res.json();
  } catch {
    body = {};
  }

  return { status: res.status, body };
}

module.exports = { callV1 };
