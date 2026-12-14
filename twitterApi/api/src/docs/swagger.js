const swaggerJsdoc = require('swagger-jsdoc');

const description = `
## Fast, Unlimited Twitter/X Data API with Crypto Intelligence

Real-time access to Twitter/X data — user profiles, tweets, timelines, followers, search, trends, and more.
Built for crypto intelligence, contract detection, and DexScreener enrichment.

---

### Quick Start

**1. Authenticate** — Add your API key to every request:
\`\`\`
X-API-Key: sk_live_your_key_here
\`\`\`

**2. Make a request:**
\`\`\`bash
curl -H "X-API-Key: sk_live_xxx" "https://api.sentinel-ct.fun/v1/user/info?username=elonmusk"
\`\`\`

**3. Paginate** — Use the \`cursor\` value from the response to get the next page:
\`\`\`bash
curl -H "X-API-Key: sk_live_xxx" "https://api.sentinel-ct.fun/v1/user/tweets?username=elonmusk&limit=20&cursor=CURSOR_VALUE"
\`\`\`

---

### Response Format

Every response follows this structure:

**Success:**
\`\`\`json
{
  "status": "success",
  "data": { ... }
}
\`\`\`

**Error:**
\`\`\`json
{
  "status": "error",
  "error": {
    "code": "RATE_LIMIT_EXCEEDED",
    "message": "Rate limit exceeded. Try again in 43 seconds."
  }
}
\`\`\`

---

### Rate Limiting & Credits

| Header | Description |
|--------|-------------|
| \`X-RateLimit-Limit\` | Requests allowed per 1-min window |
| \`X-RateLimit-Remaining\` | Requests remaining |
| \`X-RateLimit-Reset\` | Window reset timestamp |
| \`X-Credits-Used\` | Credits charged for this request |
| \`X-Credits-Remaining\` | Credit balance remaining |

### Rate Limits (based on lifetime spending)

Your rate limit increases automatically as you spend more:

| Total Spent | Rate Limit | Burst |
|-------------|------------|-------|
| Free | 30 req/min | 2 req/sec |
| $5+ | 60 req/min | 5 req/sec |
| $50+ | 100 req/min | 10 req/sec |
| $100+ | 150 req/min | 15 req/sec |
| $250+ | 300 req/min | 30 req/sec |
| $500+ | 500 req/min | 50 req/sec |
| $1,250+ | 1,000 req/min | 100 req/sec |
| $2,500+ | 2,000 req/min | 200 req/sec |

### Credit Costs

| Endpoint Type | Cost per item |
|--------------|---------------|
| User profiles | 18 credits |
| Tweets / search results | 15 credits |
| Followers / following | 15 credits |
| Trends | 15 credits |
| Minimum per request | 15 credits |

---

### Search Operators

Use Twitter's advanced search operators with \`/v1/search/tweets\`:

| Operator | Example | Description |
|----------|---------|-------------|
| \`from:\` | \`from:elonmusk\` | Tweets by user |
| \`to:\` | \`to:elonmusk\` | Replies to user |
| \`@\` | \`@elonmusk\` | Mentioning user |
| \`since:\` | \`since:2024-01-01\` | After date |
| \`until:\` | \`until:2024-12-31\` | Before date |
| \`min_faves:\` | \`min_faves:1000\` | Minimum likes |
| \`min_retweets:\` | \`min_retweets:100\` | Minimum retweets |
| \`filter:media\` | \`filter:media\` | Has media |
| \`filter:links\` | \`filter:links\` | Has links |
| \`lang:\` | \`lang:en\` | Language filter |
| \`-filter:replies\` | \`-filter:replies\` | Exclude replies |

---

### Crypto Intelligence

Tweet data is enriched with crypto intelligence:
- **Contract Detection** — Solana, Ethereum, and Base contract addresses extracted from tweet text, URLs, and images (OCR)
- **DexScreener Enrichment** — Detected contracts are enriched with token name, symbol, price, market cap, and liquidity data
- **Real-Time Monitoring** — WebSocket stream for instant new tweet alerts from monitored accounts
- **Image OCR** — Image OCR contract detection is exclusive to WebSocket streaming. REST endpoints detect contracts from text and URLs only.

Tweet data is available for **24 hours** from detection. For persistent storage, cache responses on your end.

---

### WebSocket Stream

Connect to the real-time stream via WebSocket:
\\\`\\\`\\\`
ws://your-server/v1/stream?apiKey=sk_live_xxx
\\\`\\\`\\\`

**Events:**
- \\\`new_tweet\\\` — New tweet detected from a monitored account (enriched with \\\`crypto\\\` field including contract addresses, DexScreener data, and OCR results)
- \\\`deleted_tweet\\\` — Tweet was deleted
- \\\`profile_change\\\` — Monitored account changed their profile

All streamed tweets include a \\\`crypto\\\` field with detected contract addresses, DexScreener token data, and OCR text from images (if applicable).

---

### Pricing

Credit Packs (crypto payment only, credits never expire):

| Pack | Credits |
|------|---------|
| $4.99 | 1,100,000 |
| $24.99 | 5,500,000 |
| $49.99 | 11,000,000 |
| $99.99 | 22,000,000 |
| $249.99 | 55,000,000 |
| $499.99 | 110,000,000 |
| $1,249.99 | 275,000,000 |
| $2,499.99 | 660,000,000 |

Tweet data retained for 24 hours. Cache responses on your end for persistent storage.

---

### Follow Us

- **Twitter/X:** [@sentinel_ct](https://x.com/sentinel_ct)
- **Telegram:** [Join Community](https://t.me/sentinelct)
- **Support:** [support.sentinelct@gmail.com](mailto:support.sentinelct@gmail.com)
`;

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'SentinelCT API',
      version: '1.0.0',
      description,
      contact: { email: 'admin@sentinel-ct.fun' },
    },
    servers: [
      { url: '/', description: 'Current server' },
    ],
    components: {
      securitySchemes: {
        ApiKeyAuth: {
          type: 'apiKey',
          in: 'header',
          name: 'X-API-Key',
          description: 'Your API key (format: sk_live_...)',
        },
      },
      schemas: {
        UserProfile: {
          type: 'object',
          properties: {
            userId: { type: 'string', example: '44196397' },
            username: { type: 'string', example: 'elonmusk' },
            name: { type: 'string', example: 'Elon Musk' },
            description: { type: 'string', example: 'Mars & Cars, Chips & Dips' },
            location: { type: 'string', example: 'Mars' },
            url: { type: 'string', example: 'https://t.co/xyz' },
            profileImageUrl: { type: 'string', example: 'https://pbs.twimg.com/profile_images/...' },
            profileBannerUrl: { type: 'string', example: 'https://pbs.twimg.com/profile_banners/...' },
            isVerified: { type: 'boolean', example: false },
            isBlueVerified: { type: 'boolean', example: true },
            followers: { type: 'integer', example: 200000000 },
            following: { type: 'integer', example: 800 },
            tweets: { type: 'integer', example: 50000 },
            likes: { type: 'integer', example: 40000 },
            listed: { type: 'integer', example: 150000 },
            joinedAt: { type: 'string', example: '2009-06-02T00:00:00.000Z' },
          },
        },
        Tweet: {
          type: 'object',
          properties: {
            tweetId: { type: 'string', example: '1234567890123456789' },
            authorId: { type: 'string', example: '44196397' },
            authorUsername: { type: 'string', example: 'elonmusk' },
            authorName: { type: 'string', example: 'Elon Musk' },
            authorProfileImage: { type: 'string' },
            content: { type: 'string', example: 'The future is electric' },
            type: { type: 'string', enum: ['tweet', 'retweet', 'quote', 'reply'], example: 'tweet' },
            media: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  type: { type: 'string', enum: ['photo', 'video', 'gif'] },
                  url: { type: 'string' },
                  thumbnailUrl: { type: 'string' },
                },
              },
            },
            urls: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  url: { type: 'string' },
                  expandedUrl: { type: 'string' },
                  displayUrl: { type: 'string' },
                },
              },
            },
            hashtags: { type: 'array', items: { type: 'string' } },
            mentions: { type: 'array', items: { type: 'string' } },
            engagement: {
              type: 'object',
              properties: {
                likes: { type: 'integer', example: 100000 },
                retweets: { type: 'integer', example: 20000 },
                replies: { type: 'integer', example: 5000 },
                quotes: { type: 'integer', example: 1000 },
                views: { type: 'integer', example: 50000000 },
                bookmarks: { type: 'integer', example: 2000 },
              },
            },
            tweetCreatedAt: { type: 'string', example: '2024-01-01T12:00:00.000Z' },
            lang: { type: 'string', example: 'en' },
            source: { type: 'string', example: 'Twitter Web App' },
            conversationId: { type: 'string' },
            inReplyToTweetId: { type: 'string' },
            quotedTweetId: { type: 'string' },
          },
        },
        TrendItem: {
          type: 'object',
          properties: {
            name: { type: 'string', example: '#Bitcoin' },
            url: { type: 'string' },
            tweetVolume: { type: 'integer', nullable: true, example: 125000, description: 'Tweet volume in last 24h. May be null for trends with unavailable volume data.' },
            domainContext: { type: 'string', example: 'Cryptocurrency' },
          },
        },
        ErrorResponse: {
          type: 'object',
          properties: {
            status: { type: 'string', example: 'error' },
            error: {
              type: 'object',
              properties: {
                code: { type: 'string', example: 'BAD_REQUEST' },
                message: { type: 'string', example: 'username required' },
              },
            },
          },
        },
        ResponseMeta: {
          type: 'object',
          description: 'Metadata included in every successful response body under the `meta` key.',
          properties: {
            credits_used: { type: 'integer', example: 300, description: 'Credits charged for this request' },
            credits_remaining: { type: 'integer', example: 99700, description: 'Credit balance remaining' },
            rate_limit: {
              type: 'object',
              properties: {
                limit: { type: 'integer', example: 60, description: 'Requests allowed per 1-min window' },
                remaining: { type: 'integer', example: 55, description: 'Requests remaining in window' },
                reset: { type: 'integer', example: 1712099200, description: 'Unix timestamp when window resets' },
              },
            },
          },
        },
      },
    },
    security: [{ ApiKeyAuth: [] }],
    tags: [
      { name: 'User', description: 'User profiles, timelines, followers, and social graph' },
      { name: 'Tweet', description: 'Tweet data, replies, quotes, and conversation threads' },
      { name: 'Search', description: 'Advanced tweet and user search with operators' },
      { name: 'Lists', description: 'Public Twitter/X list data — tweets, metadata, and members' },
      { name: 'Trends', description: 'Current trending topics and hashtags' },
      { name: 'Stream', description: 'Real-time WebSocket streaming with crypto enrichment, OCR contract detection, and DexScreener data' },
      { name: 'MCP', description: 'Model Context Protocol endpoint — connect Claude Desktop, Cursor, and other MCP-aware agents directly to SentinelCT' },
      { name: 'Monitor', description: 'Admin-only account monitoring management' },
    ],
  },
  apis: ['./src/routes/v1/user.js', './src/routes/v1/tweet.js', './src/routes/v1/search.js', './src/routes/v1/list.js', './src/routes/v1/trend.js'],
};

const swaggerSpec = swaggerJsdoc(options);

// MCP (Model Context Protocol) endpoint — JSON-RPC 2.0
if (!swaggerSpec.paths) swaggerSpec.paths = {};
swaggerSpec.paths['/mcp'] = {
  post: {
    summary: 'MCP server endpoint (Model Context Protocol)',
    description: `JSON-RPC 2.0 endpoint exposing the SentinelCT API as MCP tools, prompts, and resources.

---

## Configure in Claude Desktop / Cursor

Add to \`~/.claude.json\` (Claude Desktop) or your Cursor MCP config:

\`\`\`json
{
  "mcpServers": {
    "sentinelct": {
      "url": "https://sentinel-ct.fun/mcp",
      "headers": {
        "X-API-Key": "replace_me"
      }
    }
  }
}
\`\`\`

Restart Claude Desktop / Cursor and the SentinelCT tools will appear in the tool picker.

---

## Tools exposed

| Tool | Description |
|------|-------------|
| \`search_tweets\` | Advanced tweet search with operators (from:, since:, min_faves:, etc.) |
| \`search_users\` | Search X users by name or bio |
| \`get_user_profile\` | Single profile by username or userId |
| \`get_user_recent_tweets\` | Fast 1-min cached recent tweets |
| \`get_user_tweets\` | Paginated user timeline |
| \`get_user_followers\` | List followers |
| \`get_user_following\` | List following |
| \`get_tweet\` | Single tweet by ID |
| \`get_tweet_replies\` | Replies to a tweet |
| \`get_tweet_thread\` | Full conversation thread |
| \`get_list_tweets\` | List timeline (premium — 150 credits) |
| \`get_trends\` | Current X trends |

## Prompts

- \`@sentinelct/scan_kols\` — Pull recent tweets from a list of crypto KOLs and surface contracts
- \`@sentinelct/find_alpha_now\` — Search the last hour for a keyword and surface every token mention
- \`@sentinelct/analyze_token\` — Summarize sentiment, top accounts, and 24h volume for a ticker

## Resources

- \`sentinelct://account/credits\` — Cheap budget check (no /v1 hit, no credit charge)

## Notes

- Each tool call internally hits the matching \`/v1/*\` endpoint, so credits, rate limits, and abuse protections apply normally.
- Successful tool results return two content blocks: trimmed JSON + a human-readable meta block (credits remaining, rate limit, trim count).
- 429s are surfaced as MCP \`isError: true\` results so Claude/Cursor naturally back off.
`,
    tags: ['MCP'],
    security: [{ ApiKeyAuth: [] }],
    requestBody: {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            description: 'JSON-RPC 2.0 request envelope',
            properties: {
              jsonrpc: { type: 'string', example: '2.0' },
              id: { type: 'integer', example: 1 },
              method: { type: 'string', example: 'tools/list' },
              params: { type: 'object' },
            },
            required: ['jsonrpc', 'method'],
          },
        },
      },
    },
    responses: {
      200: {
        description: 'JSON-RPC 2.0 response (MCP envelope)',
      },
    },
  },
};

// WebSocket streaming documentation (not a testable REST endpoint)
swaggerSpec.paths['/v1/stream'] = {
  get: {
    summary: 'WebSocket Streaming (not a REST endpoint)',
    description: `Real-time tweet stream via WebSocket. This is **not a REST endpoint** — use a WebSocket client to connect.

---

## Connection

\`\`\`
wss://sentinel-ct.fun/v1/stream?apiKey=sk_live_xxx
\`\`\`

Pass your API key as a query parameter. The server authenticates you and opens the stream. You must subscribe to at least one account within **30 seconds** or the connection will be closed.

---

## Client → Server Messages

### Subscribe

Start receiving tweets from specific Twitter accounts. You can subscribe in batches.

\`\`\`json
{"type": "subscribe", "usernames": ["elonmusk", "pumpdotfun", "vitalikbuterin"]}
\`\`\`

### Unsubscribe

Stop receiving tweets from specific accounts. If you unsubscribe from all accounts the connection will be closed — at least one subscription is required.

\`\`\`json
{"type": "unsubscribe", "usernames": ["elonmusk"]}
\`\`\`

### Settings

Toggle connection settings. Currently supports OCR (image contract detection).

\`\`\`json
{"action": "settings", "ocr": true}
\`\`\`

OCR is **disabled by default** for faster delivery. When enabled, images in tweets are scanned for contract addresses via Tesseract OCR. Text and URL contract detection is always active regardless of this setting.

### Ping

Keep the connection alive. The server responds with a pong.

\`\`\`json
{"type": "ping"}
\`\`\`

---

## Server → Client Events

### \`connected\`

Sent immediately after authentication succeeds.

\`\`\`json
{
  "event": "connected",
  "data": {
    "message": "Connected to SentinelCT stream",
    "plan": "starter"
  }
}
\`\`\`

### \`subscribed\`

Confirmation after a subscribe message. Returns the total number of active subscriptions.

\`\`\`json
{
  "event": "subscribed",
  "data": {
    "usernames": ["elonmusk", "pumpdotfun"],
    "total": 2
  }
}
\`\`\`

### \`unsubscribed\`

Confirmation after an unsubscribe message.

\`\`\`json
{
  "event": "unsubscribed",
  "data": {
    "usernames": ["elonmusk"],
    "total": 1
  }
}
\`\`\`

### \`settings_updated\`

Confirmation after a settings change.

\`\`\`json
{
  "event": "settings_updated",
  "data": {
    "ocrEnabled": true
  }
}
\`\`\`

### \`pong\`

Response to a ping message.

\`\`\`json
{"type": "pong"}
\`\`\`

### \`new_tweet\`

A new tweet was detected from a subscribed account. Contains the full tweet data with crypto enrichment.

\`\`\`json
{
  "event": "new_tweet",
  "data": {
    "tweetId": "1234567890123456789",
    "authorId": "44196397",
    "authorUsername": "pumpdotfun",
    "type": "tweet",
    "content": "New token launched! CA: 7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU",
    "media": [
      {
        "type": "photo",
        "url": "https://pbs.twimg.com/media/...",
        "thumbnailUrl": "https://pbs.twimg.com/media/..."
      }
    ],
    "urls": [
      {
        "url": "https://t.co/abc",
        "expandedUrl": "https://pump.fun/token/...",
        "displayUrl": "pump.fun/token/..."
      }
    ],
    "hashtags": ["solana"],
    "mentions": ["solana"],
    "engagement": {
      "likes": 142,
      "retweets": 56,
      "replies": 12,
      "quotes": 3,
      "views": 45200,
      "bookmarks": 8
    },
    "inReplyToTweetId": null,
    "inReplyToUserId": null,
    "conversationId": "1234567890123456789",
    "quotedTweetId": null,
    "retweetedTweetId": null,
    "lang": "en",
    "source": "Twitter Web App",
    "tweetCreatedAt": "2026-04-05T12:30:00+00:00",
    "detectedAt": "2026-04-05T12:30:02.150Z",
    "crypto": {
      "hasContract": true,
      "contracts": [
        {
          "address": "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU",
          "chain": "solana",
          "source": "text",
          "dexData": {
            "name": "Example Token",
            "symbol": "EXT",
            "priceUsd": "0.00042",
            "marketCap": 420000,
            "liquidity": 50000,
            "chain": "solana"
          }
        }
      ],
      "ocrText": null
    }
  }
}
\`\`\`

**Tweet types:** The \`type\` field is one of \`"tweet"\`, \`"retweet"\`, \`"quote"\`, or \`"reply"\`.
- Retweets have \`retweetedTweetId\` set
- Quotes have \`quotedTweetId\` set
- Replies have \`inReplyToTweetId\` set

**Contract sources:** The \`source\` field on each contract indicates where it was detected:
- \`"text"\` — found in the tweet text
- \`"url"\` — extracted from a URL (pump.fun, dexscreener, etc.)
- \`"image_ocr"\` — detected via OCR from an image (only when OCR is enabled)

**OCR behavior:** When OCR is disabled (default), contracts with \`"source": "image_ocr"\` are stripped from the response and \`ocrText\` is null. Enable OCR to receive image-detected contracts.

### \`contract_detected\`

Sent when async enrichment discovers contracts in a tweet. This may arrive shortly after the \`new_tweet\` event for the same tweet, once DexScreener data is resolved. Same data shape as \`new_tweet\`.

\`\`\`json
{
  "event": "contract_detected",
  "data": {
    "tweetId": "1234567890123456789",
    "authorUsername": "pumpdotfun",
    "content": "...",
    "crypto": {
      "hasContract": true,
      "contracts": [{ "address": "...", "chain": "solana", "source": "text", "dexData": { ... } }]
    }
  }
}
\`\`\`

### \`deleted_tweet\`

A previously detected tweet was deleted.

\`\`\`json
{
  "event": "deleted_tweet",
  "data": {
    "tweetId": "1234567890123456789",
    "authorUsername": "pumpdotfun",
    "content": "The original tweet text before deletion..."
  }
}
\`\`\`

### \`profile_change\`

A subscribed account changed their profile. Only changed fields are included.

\`\`\`json
{
  "event": "profile_change",
  "data": {
    "username": "pumpdotfun",
    "changes": {
      "name": { "old": "pump.fun", "new": "Pump.Fun Official" },
      "bio": { "old": "Launch tokens", "new": "The #1 token launcher on Solana" }
    }
  }
}
\`\`\`

Possible change fields: \`name\`, \`bio\`, \`avatar\`, \`location\`.

### \`error\`

Sent when something goes wrong. The connection may be closed after certain errors.

\`\`\`json
{
  "event": "error",
  "data": {
    "code": "NO_SUBSCRIPTIONS",
    "message": "No subscriptions set. Send a subscribe message within 30 seconds of connecting."
  }
}
\`\`\`

Error codes:
- \`NO_SUBSCRIPTIONS\` — No subscriptions within 30 seconds, or all subscriptions removed. Connection will be closed.

---

## Quick Start Examples

### Node.js
\`\`\`javascript
// npm install ws
const WebSocket = require("ws");

const ws = new WebSocket("wss://sentinel-ct.fun/v1/stream?apiKey=sk_live_xxx");

ws.on("open", () => {
  console.log("Connected");

  // Subscribe to accounts
  ws.send(JSON.stringify({
    type: "subscribe",
    usernames: ["pumpdotfun", "elonmusk"]
  }));

  // Optional: enable OCR for image contract detection
  ws.send(JSON.stringify({ action: "settings", ocr: true }));
});

ws.on("message", (data) => {
  const msg = JSON.parse(data);

  switch (msg.event) {
    case "new_tweet":
      const tweet = msg.data;
      console.log(\\\`@\\\${tweet.authorUsername} [\\\${tweet.type}]: \\\${tweet.content}\\\`);

      // Check for contracts
      if (tweet.crypto?.contracts?.length > 0) {
        for (const c of tweet.crypto.contracts) {
          console.log(\\\`  Contract: \\\${c.address} (\\\${c.chain})\\\`);
          if (c.dexData) {
            console.log(\\\`  Token: \\\${c.dexData.symbol} — $\\\${c.dexData.priceUsd} — MCap: $\\\${c.dexData.marketCap}\\\`);
          }
        }
      }
      break;

    case "contract_detected":
      console.log(\\\`Contract found in tweet by @\\\${msg.data.authorUsername}\\\`);
      break;

    case "deleted_tweet":
      console.log(\\\`@\\\${msg.data.authorUsername} deleted: \\\${msg.data.content}\\\`);
      break;

    case "profile_change":
      console.log(\\\`@\\\${msg.data.username} changed profile:\\\`, msg.data.changes);
      break;

    case "error":
      console.error(\\\`Stream error: \\\${msg.data.message}\\\`);
      break;
  }
});

ws.on("close", (code) => console.log("Disconnected:", code));
ws.on("error", (err) => console.error("Error:", err.message));
\`\`\`

### Python
\`\`\`python
# pip install websockets
import asyncio, json, websockets

async def stream():
    uri = "wss://sentinel-ct.fun/v1/stream?apiKey=sk_live_xxx"

    async with websockets.connect(uri) as ws:
        # Subscribe to accounts
        await ws.send(json.dumps({
            "type": "subscribe",
            "usernames": ["pumpdotfun", "elonmusk"]
        }))

        # Optional: enable OCR
        await ws.send(json.dumps({"action": "settings", "ocr": True}))

        async for message in ws:
            msg = json.loads(message)
            event = msg.get("event")

            if event == "new_tweet":
                tweet = msg["data"]
                print(f"@{tweet['authorUsername']} [{tweet['type']}]: {tweet['content']}")

                for c in tweet.get("crypto", {}).get("contracts", []):
                    dex = c.get("dexData", {})
                    symbol = dex.get("symbol", "?") if dex else "?"
                    print(f"  Contract: {c['address']} ({c['chain']}) — {symbol}")

            elif event == "contract_detected":
                print(f"Contract found in tweet by @{msg['data']['authorUsername']}")

            elif event == "deleted_tweet":
                print(f"@{msg['data']['authorUsername']} deleted a tweet")

            elif event == "profile_change":
                print(f"@{msg['data']['username']} changed profile: {msg['data']['changes']}")

            elif event == "error":
                print(f"Error: {msg['data']['message']}")

asyncio.run(stream())
\`\`\`

### Go
\`\`\`go
package main

import (
    "encoding/json"
    "fmt"
    "log"
    "github.com/gorilla/websocket" // go get github.com/gorilla/websocket
)

func main() {
    c, _, err := websocket.DefaultDialer.Dial(
        "wss://sentinel-ct.fun/v1/stream?apiKey=sk_live_xxx", nil,
    )
    if err != nil {
        log.Fatal(err)
    }
    defer c.Close()

    // Subscribe
    c.WriteJSON(map[string]interface{}{
        "type": "subscribe",
        "usernames": []string{"pumpdotfun", "elonmusk"},
    })

    // Optional: enable OCR
    c.WriteJSON(map[string]interface{}{
        "action": "settings", "ocr": true,
    })

    for {
        _, message, err := c.ReadMessage()
        if err != nil {
            log.Fatal(err)
        }
        var msg map[string]interface{}
        json.Unmarshal(message, &msg)

        event, _ := msg["event"].(string)
        data, _ := msg["data"].(map[string]interface{})

        switch event {
        case "new_tweet":
            fmt.Printf("@%s [%s]: %s\\n",
                data["authorUsername"], data["type"], data["content"])
        case "contract_detected":
            fmt.Printf("Contract found: @%s\\n", data["authorUsername"])
        case "deleted_tweet":
            fmt.Printf("Deleted: @%s\\n", data["authorUsername"])
        case "profile_change":
            fmt.Printf("Profile change: @%s\\n", data["username"])
        case "error":
            fmt.Printf("Error: %s\\n", data["message"])
        }
    }
}
\`\`\`

### Browser JavaScript
\`\`\`javascript
const ws = new WebSocket("wss://sentinel-ct.fun/v1/stream?apiKey=sk_live_xxx");

ws.onopen = () => {
  ws.send(JSON.stringify({ type: "subscribe", usernames: ["pumpdotfun"] }));
};

ws.onmessage = (e) => {
  const msg = JSON.parse(e.data);

  if (msg.event === "new_tweet") {
    const t = msg.data;
    console.log(\\\`@\\\${t.authorUsername}: \\\${t.content}\\\`);

    if (t.crypto?.contracts?.length) {
      t.crypto.contracts.forEach(c =>
        console.log(\\\`  \\\${c.dexData?.symbol || c.address} on \\\${c.chain}\\\`)
      );
    }
  }

  if (msg.event === "deleted_tweet") {
    console.log(\\\`Deleted by @\\\${msg.data.authorUsername}\\\`);
  }
};

ws.onclose = (e) => console.log("Closed:", e.code);
\`\`\`

---

## Notes

- **Cost:** 15 credits per \`new_tweet\` event pushed. \`contract_detected\`, \`deleted_tweet\`, and \`profile_change\` events are free.
- **Subscription required:** You must subscribe to at least one account within 30 seconds of connecting, or the connection will be closed with code \`4001\`.
- **Unsubscribe all = disconnect:** Removing all subscriptions closes the connection.
- **Contract detection:** Text and URL contracts are always detected. Image OCR contracts require \`{"action": "settings", "ocr": true}\`.
- **Reconnection:** If the connection drops, reconnect and re-subscribe. The server does not persist subscriptions across connections.`,
    tags: ['Stream'],
    parameters: [],
    responses: {
      200: {
        description: 'This is a WebSocket endpoint — not callable via REST. See documentation above for connection details and example payloads.',
      },
    },
  },
};

// Ensure every operation explicitly has security set
for (const pathObj of Object.values(swaggerSpec.paths || {})) {
  for (const method of Object.values(pathObj)) {
    if (typeof method === 'object' && !method.security) {
      method.security = [{ ApiKeyAuth: [] }];
    }
  }
}

module.exports = swaggerSpec;
