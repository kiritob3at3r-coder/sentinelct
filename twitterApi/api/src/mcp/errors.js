/**
 * Map /v1/* error responses to MCP-friendly CallToolResult objects.
 *
 * LLMs treat `isError: true` as a stop signal in tool loops, so by surfacing
 * 429/402/etc cleanly we get free backoff behavior without enforcing it
 * ourselves.
 */

function errorResult(text) {
  return {
    isError: true,
    content: [{ type: 'text', text }],
  };
}

function mapV1Error(status, body, hint) {
  const code = body && body.error && body.error.code;
  const msg = body && body.error && body.error.message;

  if (status === 401 || code === 'MISSING_API_KEY' || code === 'INVALID_API_KEY') {
    return errorResult('Authentication failed. The X-API-Key configured in your MCP client is missing or invalid.');
  }

  if (status === 402 || code === 'CREDITS_DEPLETED') {
    return errorResult('Credits depleted. Top up at https://sentinel-ct.fun to continue.');
  }

  if (status === 403) {
    return errorResult(msg || 'Access denied. Your key may be suspended or lacks permission for this endpoint.');
  }

  if (status === 429 || code === 'RATE_LIMIT_EXCEEDED' || code === 'IP_RATE_LIMIT') {
    const retryAfter = (body && body.error && body.error.retryAfter) || 60;
    return errorResult(`Rate limit exceeded. Retry in ${retryAfter}s. Cool down before the next call to avoid further throttling.`);
  }

  if (status === 404 || code === 'NOT_FOUND') {
    return errorResult(`Not found${hint ? `: ${hint}` : ''}. Double-check the username/tweetId/listId you passed.`);
  }

  if (status === 400 || code === 'INVALID_PARAMS') {
    return errorResult(`Invalid parameters: ${msg || 'check your inputs'}.`);
  }

  if (status >= 500) {
    return errorResult(`Upstream error (${status}). Try again in a few seconds.`);
  }

  return errorResult(`Request failed (${status}): ${msg || code || 'unknown error'}.`);
}

module.exports = { mapV1Error, errorResult };
