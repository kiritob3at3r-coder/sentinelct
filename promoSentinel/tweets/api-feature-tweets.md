# API Feature Tweets

> Single-tweet drops, one feature each. Dev voice. Use these for the @sentinel_ct main account when you want to highlight a specific capability. **Lead with the pricing tweet whenever the angle fits.**

---

## ~10x cheaper than the alternatives (LEAD)

```
Real-time crypto-aware X data, ~10x cheaper than the
other providers in this space.

$4.99 → 1.1M credits
$24.99 → 5.5M credits
$49.99 → 11M credits
...all the way to $2,499.99 → 660M credits.

Pay-as-you-go. Pay in crypto. Credits never expire.

→ sentinel-ct.fun
```

---

## WebSocket streaming

```
Real-time WebSocket push for any X account.

ws = new WebSocket('wss://sentinel-ct.fun/v1/stream', {
  headers: { 'x-api-key': KEY }
});
ws.send({ action: 'subscribe', accounts: ['elonmusk'] });

Tweets land in your handler within seconds, already
enriched with crypto contract data.

→ sentinel-ct.fun
```

---

## Contract detection

```
Auto contract detection across SOL, ETH, Base, BSC —
on every tweet that flows through the SentinelCT API.

Detects from:
• Raw text (0x..., solana base58)
• Crypto URLs (pump.fun, dexscreener, gmgn, raydium...)
• Tweet images (OCR)

You don't write the regex. We did.

→ sentinel-ct.fun
```

---

## DexScreener enrichment

```
Every contract we detect comes back enriched with DexScreener data:

• Token name + symbol
• Price (USD)
• Market cap
• Liquidity
• Chain

By the time the tweet hits your handler, you already
know what token it is.

→ sentinel-ct.fun
```

---

## OCR on tweet images

```
CT loves dropping CAs as JPEGs to dodge text-only bots.

We OCR every tweet image, run contract detection on the
extracted text, and surface any addresses we find — same
DexScreener enrichment included.

The CA was always there. We just read it.

→ sentinel-ct.fun
```

---

## Bulk endpoints

```
POST /v1/user/batch — bulk profile lookup
POST /v1/tweet/batch — bulk tweet lookup

For backfills, dataset enrichment, and warming caches
without smashing your rate limit.

→ sentinel-ct.fun/docs
```

---

## Search with operators

```
GET /v1/search/tweets — full X-style operator support.

from:elonmusk doge since:2026-01-01 min_faves:1000 -filter:replies

Build the query the same way you'd build it in the X
search bar. Paginated results, with crypto enrichment
on the matches.

→ sentinel-ct.fun/docs
```

---

## Trends endpoint

```
GET /v1/trends — live X trending topics, by region or globally.

Pair it with /v1/search/tweets?q=<trend>&min_faves:1000
to surface the top tweets per trend in real time.

→ sentinel-ct.fun/docs
```

---

## Lists support

```
Track any X list as a data source.

GET /v1/list/tweets    — tweets from list members
GET /v1/list/details   — list metadata
GET /v1/list/members   — member accounts

Curated KOL groups become a single endpoint call.

→ sentinel-ct.fun/docs
```

---

## Pricing — credits never expire

```
SentinelCT API pricing in one sentence:

Pay-as-you-go credit packs from $4.99, paid in crypto,
with credits that never expire and rate limits that
auto-unlock as you spend.

No subscriptions. No expiry. No surprises.

→ sentinel-ct.fun
```

---

## Free tier

```
Free tier:
• 10,000 credits on signup
• 30 req/min
• No credit card
• Email signup, instant API key
• ~10x cheaper than the alternatives once you go paid

Email → API key → first call in under a minute.

→ sentinel-ct.fun
```

---

## Auto rate-limit promotion

```
Rate limits scale with you, automatically:

Free      → 30 req/min
$5+       → 60 req/min
$50+      → 100 req/min
$100+     → 150 req/min
$250+     → 300 req/min
$500+     → 500 req/min
$1,250+   → 1,000 req/min
$2,500+   → 2,000 req/min

No support tickets. No upgrade flow. Just keep building.
```

---

## 24+ endpoints recap

```
SentinelCT API surface, in one tweet:

👤 user/info, batch, tweets, last_tweets, followers,
   following, mentions, search, media, pinned, about
🐦 tweet/detail, batch, replies, quotes, thread
🔍 search/tweets, search/users
📈 trends
📋 list/tweets, list/details, list/members
📡 stream (WebSocket)

24+ endpoints. One key. → sentinel-ct.fun
```

---

## Crypto-native payments

```
Pay for the SentinelCT API in:
• USDC
• USDT
• SOL
• ETH
• BTC

No credit card. No KYC for normal usage.
No subscription that auto-renews.

Buy credits, burn them whenever. They never expire.

→ sentinel-ct.fun
```
