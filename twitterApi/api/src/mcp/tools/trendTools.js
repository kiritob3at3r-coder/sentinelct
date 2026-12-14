const { z } = require('zod');
const { runV1Tool } = require('./_helper');

function register(server, ctx) {
  server.registerTool(
    'get_trends',
    {
      title: 'Get current X trends',
      description: 'List current trending topics on X for a given category. Cached 5 minutes.',
      inputSchema: {
        category: z.enum(['trending', 'news', 'sports', 'entertainment'])
          .default('trending').optional()
          .describe('Trend category. Default: trending.'),
      },
    },
    async (args) => runV1Tool(ctx, '/v1/trends', args, { notFoundHint: 'no trends in that category' }),
  );
}

module.exports = { register };
