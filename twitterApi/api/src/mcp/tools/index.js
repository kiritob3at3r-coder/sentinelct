/**
 * Tool registrar — single source of truth for which MCP tools are exposed.
 */

const searchTools = require('./searchTools');
const userTools = require('./userTools');
const tweetTools = require('./tweetTools');
const listTools = require('./listTools');
const trendTools = require('./trendTools');

function registerTools(server, ctx) {
  searchTools.register(server, ctx);
  userTools.register(server, ctx);
  tweetTools.register(server, ctx);
  listTools.register(server, ctx);
  trendTools.register(server, ctx);
}

module.exports = { registerTools };
