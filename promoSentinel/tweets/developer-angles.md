# Developer Angles

> Polished, technical, B2B-friendly tweets aimed at developers, engineers, and bot teams. Sentence case. Real numbers. Code where useful. **No CT slang.**

---

## "Cheapest crypto-aware X data" angle (LEAD)

```
Real-time X/Twitter data with crypto intelligence baked
in — at roughly 10x lower unit cost than other providers
in this space.

• Contract detection (SOL/ETH/Base/BSC)
• DexScreener enrichment per address
• OCR on tweet images
• WebSocket push delivery
• 24+ REST endpoints
• Pay-as-you-go from $4.99 — credits never expire

→ sentinel-ct.fun
```

---

```
What a real-time X data API for crypto should cost:

• $4.99 → 1.1M credits
• $24.99 → 5.5M credits
• $49.99 → 11M credits
• $99.99 → 22M credits
• $249.99 → 55M credits
• ...and so on, up to $2,499.99 → 660M credits

Pay-as-you-go. Pay in crypto. Credits never expire.

→ sentinel-ct.fun
```

---

## "Real-time" angle

```
Real-time, actually:

ws = new WebSocket('wss://sentinel-ct.fun/v1/stream', {
  headers: { 'x-api-key': KEY }
});
ws.send({ action: 'subscribe', accounts: ['elonmusk'] });

Tweets land in your handler within seconds, already
enriched with detected contracts and DexScreener data.

10K free credits → sentinel-ct.fun
```

---

## "Crypto-aware data API" angle

```
SentinelCT is what happens when you build a Twitter data
API specifically for crypto:

• Contract detection across SOL/ETH/Base/BSC
• URL parsing for pump.fun, dexscreener, gmgn, raydium...
• OCR on tweet images
• DexScreener enrichment per address
• WebSocket push, not polling

The output is the same shape as any tweet object —
plus a `crypto.contracts[]` field with everything
you need.

→ sentinel-ct.fun
```

---

## "10K free credits" angle

```
SentinelCT signup, in steps:

1. Email
2. Verify
3. API key
4. 10,000 free credits in your balance
5. First call

Total time: under a minute. Then pay-as-you-go from
$4.99 — ~10x cheaper than the alternatives.

→ sentinel-ct.fun
```

---

## "No expiry" angle

```
SentinelCT API pricing in one sentence:

Pay-as-you-go credit packs from $4.99, paid in crypto,
with credits that never expire and rate limits that
auto-promote as your lifetime spend grows.

No subscriptions. No "use it or lose it". No surprises
in your inbox next month.

→ sentinel-ct.fun
```

---

## "OpenAPI" angle

```
Full OpenAPI 3 spec:
sentinel-ct.fun/docs/openapi.json

24+ endpoints across user, tweet, search, list, trends,
plus a WebSocket stream.

Generate clients in any language. Drop into Postman.
Wire into your existing pipeline.
```

---

## "Latency" angle

```
What "real-time" means for SentinelCT:

• Cached REST endpoints: ~50ms response
• Streaming events: pushed within seconds of the
  tweet landing on X

Your sniper bot is only as fast as the data feeding it.

→ sentinel-ct.fun
```

---

## "Built for builders" angle

```
What you actually want from a Twitter data API for
crypto trading:

✅ Cheapest unit cost on the market
✅ One API key, instant signup
✅ WebSocket streaming, not polling
✅ Contract detection in the response
✅ Token data already attached
✅ Pay-as-you-go, credits never expire
✅ Crypto payments
✅ Real-time

SentinelCT: ✅ all of the above.

→ sentinel-ct.fun
```

---

## "Backfill" angle

```
Backfilling a dataset of crypto twitter activity?

POST /v1/user/batch       — 100 profiles per request
GET  /v1/user/last_tweets — recent tweets per account
POST /v1/tweet/batch      — bulk tweet detail

Pay-as-you-go credits = predictable cost.
Credits never expire = backfill at your own pace.

→ sentinel-ct.fun/docs
```

---

## "Search operators" angle

```
GET /v1/search/tweets supports the full set of X search
operators:

  from:elonmusk
  doge
  since:2026-01-01
  min_faves:1000
  -filter:replies

Build the query the same way you'd build it in the X
search bar. Paginated, with crypto enrichment on the
matches.

→ sentinel-ct.fun/docs
```

---

## "Bulk endpoints" angle

```
Need to look up 100 X profiles in one shot?

POST /v1/user/batch
{
  "usernames": ["elonmusk", "vitalikbuterin", ...]
}

Returns all 100 profiles in a single response, billed
per profile, no rate-limit smashing.

→ sentinel-ct.fun/docs
```

---

## "Pricing comparison" angle (no competitor names)

```
Most data APIs:
• Monthly subscription
• Quota expires monthly
• Rate-limit you the moment you exceed your tier
• Force you onto an annual contract for "real" usage

SentinelCT:
• Pay-as-you-go credit packs from $4.99
• Credits never expire
• Rate limits auto-promote as you spend
• Crypto payments, no card needed

→ sentinel-ct.fun
```

---

## "OCR matters" angle

```
A non-trivial chunk of crypto twitter pastes contract
addresses as JPEG screenshots — specifically to dodge
text-only parsers.

If your data pipeline doesn't OCR images, you're
silently dropping signal.

SentinelCT runs OCR on every tweet image where a
contract might be hiding. Results come back with
the contract attached.

→ sentinel-ct.fun
```

---

## "B2B" angle

```
Building a Twitter alerting product, a crypto dashboard,
a sniper bot, a research tool, an OSINT platform — and
need real-time X data with crypto intelligence baked in?

That's exactly what SentinelCT is.

24+ endpoints, WebSocket stream, ~50ms response,
contract detection, DexScreener enrichment, OCR.

10K free credits → sentinel-ct.fun
```

---

## "Stack diagram" angle

```
Architecture for a real-time crypto sniper:

  [SentinelCT WebSocket]
          ↓ tweets within seconds, contracts attached
  [Your event handler]
          ↓ filter logic
  [Trade execution]

The first box is the part that's hard to build and
easy to outsource.

→ sentinel-ct.fun
```

---

## "Quick start" angle

```
SentinelCT API quick start:

1. Sign up — sentinel-ct.fun
2. Grab your API key
3. curl 'https://sentinel-ct.fun/v1/user/info?username=elonmusk' \
      -H 'x-api-key: YOUR_KEY'
4. Done. 10K free credits.

Pay-as-you-go from $4.99 — ~10x cheaper than the
alternatives. Credits never expire.
```

---

## "Open contract spec" angle

```
Every detected contract on SentinelCT comes back as:

{
  address: "0x...",
  chain: "ethereum",
  source: "text" | "url" | "ocr",
  symbol: "PEPE",
  priceUsd: "0.00001234",
  marketCap: 12345678,
  liquidity: 500000
}

Same shape across SOL/ETH/Base/BSC. Drop straight into
your trading logic.

→ sentinel-ct.fun/docs
```
