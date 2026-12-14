/**
 * Shared tool helper. Calls /v1, trims, builds the CallToolResult.
 */

const { callV1 } = require('../apiClient');
const { trimResponse } = require('../trim');
const { mapV1Error } = require('../errors');
const { formatMeta } = require('../meta');

async function runV1Tool(ctx, path, params, options = {}) {
  const { status, body } = await callV1(path, params, ctx);

  if (status < 200 || status >= 300 || (body && body.status === 'error')) {
    return mapV1Error(status, body, options.notFoundHint);
  }

  const data = body && body.data;
  const apiMeta = (body && body.meta) || {};

  const limit = (params && params.limit) || options.maxItems || 20;
  const trimResult = trimResponse(data, {
    maxItems: limit,
    byteBudget: options.byteBudget || 8192,
  });

  const trimmedJson = JSON.stringify(trimResult.trimmed, null, 0);
  const metaText = formatMeta(apiMeta, trimResult);

  return {
    content: [
      { type: 'text', text: trimmedJson },
      { type: 'text', text: metaText },
    ],
  };
}

module.exports = { runV1Tool };
