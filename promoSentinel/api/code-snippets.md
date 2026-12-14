# API Code Snippets

> Ready-to-paste code samples for tweets, threads, blog posts, and the README. All examples assume an API key in `x-api-key`.

---

## cURL

### Get a profile

```bash
curl https://sentinel-ct.fun/v1/user/info?username=elonmusk \
  -H "x-api-key: YOUR_KEY"
```

### Get a tweet by ID

```bash
curl "https://sentinel-ct.fun/v1/tweet/detail?id=1234567890" \
  -H "x-api-key: YOUR_KEY"
```

### Bulk profile lookup

```bash
curl -X POST https://sentinel-ct.fun/v1/user/batch \
  -H "x-api-key: YOUR_KEY" \
  -H "content-type: application/json" \
  -d '{"usernames":["elonmusk","vitalikbuterin","aeyakovenko"]}'
```

### Search tweets with operators

```bash
curl "https://sentinel-ct.fun/v1/search/tweets?q=from:elonmusk%20doge%20min_faves:1000" \
  -H "x-api-key: YOUR_KEY"
```

### Get live trends

```bash
curl "https://sentinel-ct.fun/v1/trends" \
  -H "x-api-key: YOUR_KEY"
```

---

## JavaScript / Node.js

### Fetch a profile

```javascript
const res = await fetch(
  'https://sentinel-ct.fun/v1/user/info?username=elonmusk',
  { headers: { 'x-api-key': process.env.SENTINEL_KEY } }
);
const profile = await res.json();
console.log(profile);
```

### Stream tweets via WebSocket

```javascript
import WebSocket from 'ws';

const ws = new WebSocket('wss://sentinel-ct.fun/v1/stream', {
  headers: { 'x-api-key': process.env.SENTINEL_KEY },
});

ws.on('open', () => {
  ws.send(JSON.stringify({
    action: 'subscribe',
    accounts: ['elonmusk', 'aeyakovenko', 'VitalikButerin'],
  }));
});

ws.on('message', (raw) => {
  const event = JSON.parse(raw);

  if (event.type === 'tweet') {
    const { author, content, crypto } = event.tweet;
    console.log(`@${author.username}: ${content}`);

    if (crypto?.hasContract) {
      crypto.contracts.forEach((c) => {
        console.log(
          `  → ${c.symbol} (${c.chain}) — $${c.priceUsd} — MC $${c.marketCap}`
        );
      });
    }
  }
});
```

### React to a contract drop

```javascript
ws.on('message', (raw) => {
  const e = JSON.parse(raw);
  if (e.type !== 'tweet' || !e.tweet.crypto?.hasContract) return;

  for (const contract of e.tweet.crypto.contracts) {
    // hand off to your trading logic
    handleNewContract({
      address: contract.address,
      chain: contract.chain,
      symbol: contract.symbol,
      mc: contract.marketCap,
      liquidity: contract.liquidity,
      tweet: e.tweet,
    });
  }
});
```

---

## Python

### Fetch a profile

```python
import os
import requests

res = requests.get(
    "https://sentinel-ct.fun/v1/user/info",
    params={"username": "elonmusk"},
    headers={"x-api-key": os.environ["SENTINEL_KEY"]},
)
profile = res.json()
print(profile)
```

### Stream tweets via WebSocket

```python
import json
import os
import websocket

API_KEY = os.environ["SENTINEL_KEY"]

def on_open(ws):
    ws.send(json.dumps({
        "action": "subscribe",
        "accounts": ["elonmusk", "aeyakovenko", "VitalikButerin"],
    }))

def on_message(ws, raw):
    event = json.loads(raw)
    if event.get("type") != "tweet":
        return

    tweet = event["tweet"]
    print(f"@{tweet['author']['username']}: {tweet['content']}")

    crypto = tweet.get("crypto") or {}
    if crypto.get("hasContract"):
        for c in crypto["contracts"]:
            print(f"  → {c['symbol']} ({c['chain']}) — ${c['priceUsd']}")

ws = websocket.WebSocketApp(
    "wss://sentinel-ct.fun/v1/stream",
    header=[f"x-api-key: {API_KEY}"],
    on_open=on_open,
    on_message=on_message,
)
ws.run_forever()
```

---

## Tweet-sized code snippets

### Snippet 1 — minimal stream (fits in a tweet)

```javascript
const ws = new WebSocket('wss://sentinel-ct.fun/v1/stream', {
  headers: { 'x-api-key': KEY }
});
ws.on('open', () => ws.send(JSON.stringify({
  action: 'subscribe', accounts: ['elonmusk']
})));
ws.on('message', m => console.log(JSON.parse(m)));
```

### Snippet 2 — minimal cURL (fits in a tweet)

```bash
curl https://sentinel-ct.fun/v1/user/info?username=elonmusk \
  -H "x-api-key: KEY"
```

### Snippet 3 — react to contract (fits in a tweet)

```javascript
ws.on('message', m => {
  const e = JSON.parse(m);
  if (e.tweet?.crypto?.hasContract)
    snipe(e.tweet.crypto.contracts[0].address);
});
```

---

## Thread-friendly code patterns

### Pattern A — log every tweet, log contracts separately

```javascript
const tweets = [];
const contracts = [];

ws.on('message', (m) => {
  const e = JSON.parse(m);
  if (e.type !== 'tweet') return;

  tweets.push(e.tweet);
  if (e.tweet.crypto?.hasContract) {
    contracts.push(...e.tweet.crypto.contracts);
  }
});
```

### Pattern B — debounce per account (avoid spammers)

```javascript
const lastSeen = new Map();

ws.on('message', (m) => {
  const e = JSON.parse(m);
  if (e.type !== 'tweet') return;

  const key = e.tweet.author.username;
  const now = Date.now();
  if (now - (lastSeen.get(key) || 0) < 5000) return;
  lastSeen.set(key, now);

  handle(e.tweet);
});
```

### Pattern C — backfill recent tweets on connect

```javascript
ws.on('open', async () => {
  const accounts = ['elonmusk', 'aeyakovenko'];

  // pull last 20 tweets each as a warm cache
  for (const u of accounts) {
    const r = await fetch(
      `https://sentinel-ct.fun/v1/user/last_tweets?username=${u}&limit=20`,
      { headers: { 'x-api-key': KEY } }
    );
    const recent = await r.json();
    seedCache(u, recent);
  }

  ws.send(JSON.stringify({ action: 'subscribe', accounts }));
});
```

---

## Reference docs

- Full endpoint reference: https://sentinel-ct.fun/docs
- OpenAPI spec: https://sentinel-ct.fun/docs/openapi.json
- FAQ: https://sentinel-ct.fun/faq
