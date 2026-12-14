/**
 * Reusable prompts. Users can invoke them as @sentinelct/scan_kols ... in
 * Claude Desktop / Cursor.
 */

const { z } = require('zod');

function registerPrompts(server, _ctx) {
  server.registerPrompt(
    'scan_kols',
    {
      title: 'Scan KOLs for fresh signal',
      description: 'Pull recent tweets from a list of crypto KOLs and surface any contract addresses, tickers, or coordinated narratives.',
      argsSchema: {
        usernames: z.string().describe('Comma-separated Twitter handles, e.g. "elonmusk,vitalikbuterin,cobie"'),
        hours_back: z.string().optional().describe('How many hours of history to scan (default 6)'),
      },
    },
    ({ usernames, hours_back }) => {
      const hours = hours_back || '6';
      const list = (usernames || '').split(',').map((s) => s.trim()).filter(Boolean);
      const text = [
        `You are scanning crypto KOLs on X for fresh signal in the last ${hours} hours.`,
        '',
        'Procedure:',
        `1. For each handle below, call get_user_recent_tweets(username, limit=20).`,
        '2. Filter to tweets posted in the last ' + hours + ' hours.',
        '3. Identify any contract addresses (0x... for EVM, base58 for Solana), token tickers ($XYZ), or repeated narratives across handles.',
        '4. After every tool call, glance at the meta block — if credits or rate limit is shrinking fast, stop and summarize what you have.',
        '',
        'Handles to scan:',
        ...list.map((u) => `  - ${u}`),
        '',
        'Output a concise bullet summary grouped by token/narrative, with a per-handle activity count.',
      ].join('\n');
      return {
        messages: [
          { role: 'user', content: { type: 'text', text } },
        ],
      };
    },
  );

  server.registerPrompt(
    'find_alpha_now',
    {
      title: 'Find fresh alpha right now',
      description: 'Search the last hour of X for a keyword (e.g. pump.fun, runes, depin) and surface every token mention.',
      argsSchema: {
        keyword: z.string().describe('Search keyword, e.g. "pump.fun"'),
        min_faves: z.string().optional().describe('Minimum favorites filter (default 50)'),
      },
    },
    ({ keyword, min_faves }) => {
      const minF = min_faves || '50';
      const text = [
        `Find fresh alpha for keyword: "${keyword}" with min_faves:${minF}.`,
        '',
        'Procedure:',
        `1. Compute today's date in YYYY-MM-DD form. Call search_tweets with query: "${keyword} min_faves:${minF} since:<today> -filter:replies", limit=30, sort=latest.`,
        '2. Extract every contract address, ticker, and project name from the trimmed results.',
        '3. If credits permit, call search_tweets again with sort=top to compare.',
        '4. After each call, watch the meta block — back off if you see "trimmed from" growing or rate limit shrinking.',
        '',
        'Output: ranked list of tickers/contracts with mention count, top tweet per item, and a short take on signal vs noise.',
      ].join('\n');
      return {
        messages: [
          { role: 'user', content: { type: 'text', text } },
        ],
      };
    },
  );

  server.registerPrompt(
    'analyze_token',
    {
      title: 'Analyze a token on X',
      description: 'Summarize sentiment, top accounts, and 24h mention volume for a given ticker.',
      argsSchema: {
        ticker: z.string().describe('Token ticker including $, e.g. "$PEPE"'),
      },
    },
    ({ ticker }) => {
      const t = ticker.startsWith('$') ? ticker : `$${ticker}`;
      const text = [
        `Analyze ${t} on X over the last 24 hours.`,
        '',
        'Procedure:',
        `1. Call search_tweets with query "${t} -filter:replies", limit=30, sort=top.`,
        `2. Call search_tweets with query "${t}", limit=30, sort=latest.`,
        `3. Call search_users with query "${t.replace('$', '')}" to find dedicated accounts.`,
        '4. Tally unique authors, count mentions, identify the dominant narrative (positive/negative/launch/dump).',
        '',
        'Output: a one-paragraph sentiment summary + bullet list of top 5 accounts driving conversation + estimated 24h mention volume. Include the credits spent at the end.',
      ].join('\n');
      return {
        messages: [
          { role: 'user', content: { type: 'text', text } },
        ],
      };
    },
  );
}

module.exports = { registerPrompts };
