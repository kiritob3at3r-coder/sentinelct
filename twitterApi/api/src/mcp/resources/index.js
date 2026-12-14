/**
 * Read-only MCP resources.
 *
 * sentinelct://account/credits — cheap budget check (no /v1 hit, no credit
 * charge). Lets the model proactively check whether it has headroom before
 * starting a long sweep.
 */

const { getRateTier } = require('../../config');

function registerResources(server, ctx) {
  server.registerResource(
    'account_credits',
    'sentinelct://account/credits',
    {
      title: 'Account credits & rate limit',
      description: 'Current credit balance, lifetime spend, rate limit tier, and concurrent slot count for the calling API key. Read this BEFORE starting a long sweep so you know your budget. Costs nothing — does not hit /v1.',
      mimeType: 'application/json',
    },
    async (uri) => {
      const k = ctx.keyDoc || {};
      const tier = getRateTier(k.totalSpent || 0);
      const payload = {
        plan: k.plan || 'free',
        credits: k.credits ?? null,
        creditsUsedThisMonth: k.creditsUsedThisMonth ?? null,
        totalSpent: k.totalSpent || 0,
        rateLimit: {
          requestsPerMinute: k.rateLimitOverride || tier.rateLimit,
          burst: tier.burst,
          concurrent: tier.concurrent,
        },
        isActive: k.isActive !== false,
        isSuspended: k.isSuspended === true,
      };
      return {
        contents: [
          {
            uri: uri.href || 'sentinelct://account/credits',
            mimeType: 'application/json',
            text: JSON.stringify(payload, null, 2),
          },
        ],
      };
    },
  );
}

module.exports = { registerResources };
