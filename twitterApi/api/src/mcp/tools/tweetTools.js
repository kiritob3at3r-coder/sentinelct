const { z } = require('zod');
const { runV1Tool } = require('./_helper');

function register(server, ctx) {
  server.registerTool(
    'get_tweet',
    {
      title: 'Get tweet by ID',
      description: 'Fetch a single tweet with full engagement, media, quoted/retweeted refs, and crypto enrichment. ~15 credits.',
      inputSchema: {
        tweetId: z.string().min(1).describe('Numeric tweet ID'),
      },
    },
    async (args) => runV1Tool(ctx, '/v1/tweet/detail', args, { notFoundHint: 'tweet not found or deleted', maxItems: 1 }),
  );

  server.registerTool(
    'get_tweet_replies',
    {
      title: 'Get tweet replies',
      description: 'List replies to a tweet (paginated). ~15 credits per reply returned.',
      inputSchema: {
        tweetId: z.string().min(1).describe('Numeric tweet ID'),
        limit: z.number().int().min(1).max(50).default(20).optional(),
        cursor: z.string().optional(),
      },
    },
    async (args) => runV1Tool(ctx, '/v1/tweet/replies', args, { notFoundHint: 'tweet not found or has no replies' }),
  );

  server.registerTool(
    'get_tweet_thread',
    {
      title: 'Get tweet conversation thread',
      description: 'Fetch the full conversation thread containing a tweet (parent + replies in order). ~15 credits per tweet in the thread.',
      inputSchema: {
        tweetId: z.string().min(1).describe('Numeric tweet ID'),
      },
    },
    async (args) => runV1Tool(ctx, '/v1/tweet/thread', args, { notFoundHint: 'tweet not found' }),
  );
}

module.exports = { register };
