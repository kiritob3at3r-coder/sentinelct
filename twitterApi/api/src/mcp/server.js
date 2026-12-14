/**
 * MCP server factory.
 *
 * Builds a fresh McpServer wired with all SentinelCT tools, prompts, and
 * resources. Called once per HTTP request from the router (stateless mode).
 */

const { McpServer } = require('@modelcontextprotocol/sdk/server/mcp.js');
const { registerTools } = require('./tools');
const { registerPrompts } = require('./prompts');
const { registerResources } = require('./resources');

function createMcpServer(context) {
  const server = new McpServer({
    name: 'sentinelct',
    version: '0.1.0',
    title: 'SentinelCT — Crypto-aware X data',
    description:
      'Crypto-aware X (Twitter) data: search tweets/users, read tweets, ' +
      'replies, threads, profiles, followers, lists, and trends.',
    websiteUrl: 'https://sentinel-ct.fun',
    icons: [
      {
        src: 'https://sentinel-ct.fun/icon.svg',
        mimeType: 'image/svg+xml',
        sizes: ['any'],
      },
      {
        src: 'https://sentinel-ct.fun/apple-touch-icon.png',
        mimeType: 'image/png',
        sizes: ['180x180'],
      },
    ],
  });

  registerTools(server, context);
  registerPrompts(server, context);
  registerResources(server, context);

  // SDK 1.29 unconditionally attaches `execution: { taskSupport: 'forbidden' }`
  // to every tool from the experimental "tasks" SEP. That field is not in the
  // stable MCP tool schema and trips up strict clients (notably claude.ai's
  // web Custom Connector UI, which silently drops tools whose definitions
  // contain unknown top-level fields). Strip it before the SDK serializes
  // tools/list responses.
  for (const tool of Object.values(server._registeredTools || {})) {
    delete tool.execution;
  }

  return server;
}

module.exports = { createMcpServer };
