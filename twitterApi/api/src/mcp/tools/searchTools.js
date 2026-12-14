const { z } = require('zod');
const { runV1Tool } = require('./_helper');

function register(server, ctx) {
  server.registerTool(
    'search_tweets',
    {
      title: 'Search tweets',
      description: [
        'Advanced X/Twitter tweet search with crypto enrichment.',
        'Supports the full Twitter search operator set:',
        '  from:username, to:username, @mention,',
        '  since:YYYY-MM-DD, until:YYYY-MM-DD,',
        '  min_faves:N, min_retweets:N, min_replies:N,',
        '  filter:media, filter:links, filter:images, filter:videos,',
        '  -filter:replies, -filter:retweets,',
        '  lang:en, $TICKER, #hashtag.',
        'Examples:',
        '  "from:elonmusk doge"',
        '  "$SOL min_faves:100 -filter:replies since:2026-04-01"',
        '  "pump.fun filter:links lang:en"',
        'Costs ~15 credits per tweet returned. Returns trimmed top-level tweet objects with crypto.contracts[] preserved.',
      ].join('\n'),
      inputSchema: {
        query: z.string().min(1).describe('Search query, supports Twitter operators'),
        limit: z.number().int().min(1).max(50).default(20).optional()
          .describe('Max tweets to return (default 20, max 50)'),
        cursor: z.string().optional().describe('Pagination cursor from a previous response'),
        sort: z.enum(['latest', 'top']).default('latest').optional()
          .describe('Sort by latest (default) or top'),
      },
    },
    async (args) => runV1Tool(ctx, '/v1/search/tweets', args, { notFoundHint: 'no results for query' }),
  );

  server.registerTool(
    'search_users',
    {
      title: 'Search users',
      description: 'Search X/Twitter users by name, handle, or bio keyword. Returns trimmed profile objects. ~18 credits per profile.',
      inputSchema: {
        query: z.string().min(1).describe('Search keyword (name, handle, or bio fragment)'),
        limit: z.number().int().min(1).max(50).default(20).optional(),
        cursor: z.string().optional(),
      },
    },
    async (args) => runV1Tool(ctx, '/v1/search/users', args, { notFoundHint: 'no users matched query' }),
  );
}

module.exports = { register };
