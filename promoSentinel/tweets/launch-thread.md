# Launch Thread

> The "here's what we built / here's what it does" thread. Use it for the actual launch, then re-edit and reuse on major milestones (new chain support, new endpoint, big version bump, etc.).

---

## Version A — Trader voice (CT-leaning)

### 1/

```
introducing SentinelCT 🛡️

real-time twitter intelligence for crypto.
~10x cheaper than the alternatives.

stream every tweet from any X account, with the contract
already attached. SOL, ETH, Base, BSC.

10k credits free.

🧵
```

### 2/

```
the problem:

by the time you've seen the tweet, copied the CA, opened
dexscreener, and decided to ape — the candle is gone.

CT moves the market. and CT is too fast for humans.
```

### 3/

```
the fix:

we sit on the firehose. every new tweet from accounts you
watch lands within seconds — already enriched with contract,
chain, price, MC, liquidity.

your sniper bot is only as fast as the data feeding it.
```

### 4/

```
two surfaces, one brain:

🤖 @sentinelCT_bot — telegram bot, zero code, alerts
   pushed to your DM, group, channel, or your own bot.

🛠️ sentinel-ct.fun — REST + WebSocket API for builders.
   24+ endpoints, websocket streaming, contract detection.
```

### 5/

```
contract detection:

we read CAs from
- raw text (0x..., solana base58)
- crypto URLs (pump.fun, dexscreener, gmgn, raydium...)
- tweet images via OCR (yes, JPEGs included)

every contract auto-enriched with dexscreener data.
```

### 6/

```
pricing:

API → pay-as-you-go credit packs from $4.99
       credits never expire. pay in crypto.

TG bot → free 48h trial (10 accts).
         plans from $15/mo. pay in crypto.

no monthly burn games. no credit card.
```

### 7/

```
get in:

🌐 sentinel-ct.fun
🤖 @sentinelCT_bot
💬 t.me/sentinelct

10k free credits when you sign up.
48h free trial when you start the bot.

stop refreshing CT. start streaming it.
```

---

## Version B — Developer voice (technical)

### 1/

```
SentinelCT — a fast, crypto-aware Twitter/X data API
with built-in contract detection and DexScreener enrichment.

REST + WebSocket. 24+ endpoints. ~50ms response.
~10x cheaper than the alternatives.

10K free credits on signup → sentinel-ct.fun

🧵
```

### 2/

```
What you get:

• Profile lookups (single + batch)
• Tweet detail, replies, quotes, threads
• Search with full X operator support
• Lists, trends, mentions, followers
• A WebSocket stream for real-time tweet push
• Crypto contract detection on every tweet
• DexScreener enrichment per address
• OCR on tweet images
```

### 3/

```
Quick start:

curl https://sentinel-ct.fun/v1/user/info?username=elonmusk \
  -H "x-api-key: YOUR_KEY"

That's it. Email signup → API key → first call in under
a minute. 10K free credits to play with.
```

### 4/

```
Streaming, in plain English:

ws = new WebSocket('wss://sentinel-ct.fun/v1/stream', {
  headers: { 'x-api-key': KEY }
});
ws.send({ action: 'subscribe', accounts: ['elonmusk'] });

Each event arrives with the tweet, the author, any media,
and — if relevant — auto-detected contracts already enriched
with DexScreener data.
```

### 5/

```
Contract detection:

Detects across Solana, Ethereum, Base, and BSC.

Sources:
• Raw addresses in tweet text
• Addresses inside known crypto URLs
  (pump.fun, dexscreener, birdeye, raydium, gmgn,
   etherscan, bscscan, basescan, solscan, jup.ag, ...)
• Addresses inside tweet images (OCR)

Each detected contract → DexScreener lookup → token
name, symbol, price, MC, liquidity, chain.
```

### 6/

```
Pricing:

Pay-as-you-go credit packs from $4.99 (1.1M credits) to
$2,499.99 (660M credits). Pay in USDC, USDT, SOL, ETH, BTC.

Credits never expire.

Rate limits auto-promote based on lifetime spend:
30 → 60 → 100 → 150 → 300 → 500 → 1000 → 2000 req/min
```

### 7/

```
For traders who don't want to write code:
@sentinelCT_bot — the same intelligence delivered to
Telegram. Free 48h trial, plans from $15/mo.

For builders:
sentinel-ct.fun → 10K free credits → ship.

Docs: sentinel-ct.fun/docs
OpenAPI: sentinel-ct.fun/docs/openapi.json
```

---

## Version C — Mini launch (single tweet, when threads are too much)

```
SentinelCT 🛡️ — real-time X data API + Telegram bot
for crypto.

⚡ WebSocket streaming
🪙 Auto contract detection (SOL/ETH/Base/BSC)
📊 DexScreener data inline
🖼️ OCR on screenshots
💸 Pay in crypto, credits never expire
🆓 10K free credits

→ sentinel-ct.fun
🤖 @sentinelCT_bot
```
