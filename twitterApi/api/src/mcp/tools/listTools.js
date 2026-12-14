const { z } = require('zod');
const { runV1Tool } = require('./_helper');

function register(server, ctx) {
  server.registerTool(
    'get_list_tweets',
    {
      title: 'Get list timeline (premium)',
      description: 'Fetch tweets from a Twitter list timeline. PREMIUM endpoint — costs 150 credits per request regardless of result count. Use sparingly.',
      inputSchema: {
        listId: z.string().min(1).describe('Numeric Twitter list ID'),
        limit: z.number().int().min(1).max(50).default(20).optional(),
        cursor: z.string().optional(),
      },
    },
    async (args) => runV1Tool(ctx, '/v1/list/tweets', args, { notFoundHint: 'list not found or empty' }),
  );
}

module.exports = { register };
