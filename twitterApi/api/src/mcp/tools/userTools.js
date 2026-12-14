const { z } = require('zod');
const { runV1Tool } = require('./_helper');

function register(server, ctx) {
  server.registerTool(
    'get_user_profile',
    {
      title: 'Get user profile',
      description: 'Fetch a single X/Twitter profile (followers, bio, joined date, verification, etc.). Pass either username OR userId. Cached 5min. ~18 credits.',
      inputSchema: {
        username: z.string().optional().describe('Twitter handle without @ (e.g. "elonmusk")'),
        userId: z.string().optional().describe('Numeric Twitter user ID'),
      },
    },
    async (args) => runV1Tool(ctx, '/v1/user/info', args, { notFoundHint: 'user not found', maxItems: 1 }),
  );

  server.registerTool(
    'get_user_recent_tweets',
    {
      title: 'Get user recent tweets (fast path)',
      description: 'Fast 1-minute-cached endpoint for the most recent tweets from a user. Use this when you want the latest activity, not historical context. ~15 credits per tweet.',
      inputSchema: {
        username: z.string().min(1).describe('Twitter handle without @'),
        limit: z.number().int().min(1).max(50).default(20).optional(),
      },
    },
    async (args) => runV1Tool(ctx, '/v1/user/last_tweets', args, { notFoundHint: 'user not found' }),
  );

  server.registerTool(
    'get_user_tweets',
    {
      title: 'Get user tweets (paginated)',
      description: 'Paginated user timeline. Use cursor for next page. ~15 credits per tweet.',
      inputSchema: {
        username: z.string().min(1).describe('Twitter handle without @'),
        limit: z.number().int().min(1).max(50).default(20).optional(),
        cursor: z.string().optional(),
      },
    },
    async (args) => runV1Tool(ctx, '/v1/user/tweets', args, { notFoundHint: 'user not found' }),
  );

  server.registerTool(
    'get_user_followers',
    {
      title: 'Get user followers',
      description: 'List a users followers (paginated). ~15 credits per follower returned.',
      inputSchema: {
        username: z.string().min(1).describe('Twitter handle without @'),
        limit: z.number().int().min(1).max(50).default(20).optional(),
        cursor: z.string().optional(),
      },
    },
    async (args) => runV1Tool(ctx, '/v1/user/followers', args, { notFoundHint: 'user not found' }),
  );

  server.registerTool(
    'get_user_following',
    {
      title: 'Get user following',
      description: 'List the accounts a user follows (paginated). ~15 credits per profile.',
      inputSchema: {
        username: z.string().min(1).describe('Twitter handle without @'),
        limit: z.number().int().min(1).max(50).default(20).optional(),
        cursor: z.string().optional(),
      },
    },
    async (args) => runV1Tool(ctx, '/v1/user/following', args, { notFoundHint: 'user not found' }),
  );
}

module.exports = { register };
