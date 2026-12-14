# Core Positioning

> What we are, who we're for, and why we win. Everything else in this folder is downstream of this file.

---

## What SentinelCT is, in one sentence

**SentinelCT is real-time Twitter/X intelligence for crypto** — a developer API and a Telegram bot that monitor any account and detect token contracts the moment they hit the timeline.

---

## What SentinelCT is, in one paragraph

SentinelCT turns any X account into a live signal. Point it at a wallet-adjacent KOL, a project's official handle, or a quiet researcher, and you get every tweet within seconds — already enriched with the contract address, chain, price, market cap, and liquidity. Builders use the **REST + WebSocket API** to power trading bots, alert systems, and dashboards. Traders use the **Telegram bot** to get the same intelligence delivered straight to their phone the moment it hits CT, without writing a line of code. One brand, two products, the same edge.

---

## Two product tracks, one brand

| | Telegram Bot | API |
|---|---|---|
| **Audience** | Crypto traders, snipers, alpha hunters, KOL-stalkers | Developers, trading-bot teams, data engineers, B2B |
| **Surface** | [@sentinelCT_bot](https://t.me/sentinelCT_bot) on Telegram | REST + WebSocket at sentinel-ct.fun |
| **Promise** | "See every tweet from the accounts that move the market — with the contract already attached." | "Real-time X data with crypto intelligence baked in. One key, no approval, credits never expire." |
| **Voice** | Bold, crypto-native, CT slang, edgy | Polished, technical, B2B-friendly |
| **Pricing model** | Monthly subscription tiers | Pay-as-you-go credit packs |
| **Folder** | `tg-bot/` | `api/` |

The two products share the same underlying intelligence pipeline. The TG bot is the "consumer" face, the API is the "developer" face. **Cross-promotion is allowed and encouraged** — but the messaging tracks are kept distinct so each audience hears the language that converts them.

---

## Who we're for

### Primary audiences

1. **Crypto traders & snipers** — they need to see contracts the *second* a KOL drops them. They want a Telegram bot, not a SDK.
2. **Developers building trading bots / sniper bots** — they need a clean API with WebSocket streams and contract enrichment so they can focus on the trading logic, not the data layer.
3. **Crypto data teams & analytics dashboards** — they need bulk profile and tweet endpoints to backfill datasets and watch trends.
4. **KOL trackers & researchers** — they want to monitor a list of accounts and get notified on every move.

### Secondary audiences

5. Telegram bot operators who want to add Twitter signals to their existing tooling (resell our data via the API).
6. Discord bot builders, dashboard makers, content monitoring systems.
7. OSINT and brand monitoring use cases (smaller market for us, but the API serves it).

### Who we are NOT for

- People who want a general-purpose Twitter analytics tool with sentiment graphs and historical trends. We're built for **real-time signal**, not BI dashboards.
- People who need 100% guaranteed delivery with SLAs (we run a fast, best-effort streaming service — not a regulated data feed).
- People who think this is a token or a "trading group". It's tooling. Tools don't moon.

---

## Why we win

Pick any 3 of these for any given piece of copy. Don't list all 8 every time. **Lead with #1 whenever it fits.**

1. **~10x cheaper** than other real-time X data APIs (and the TG bot is **3-4x cheaper** than other alpha-routing bots).
2. **Built for crypto, not bolted on.** Contract detection, DexScreener enrichment, and OCR on tweet images are first-class features — not "do it yourself with the raw text".
3. **Real-time, not polled.** WebSocket streams push tweets within seconds. The TG bot sends them within seconds of that.
4. **Email signup, instant API key.** Sign up with email, get 10,000 free credits, start streaming immediately. No approval queue.
5. **Credits never expire.** Buy once, use forever. No subscription lock-in for the API. (The TG bot has plans, but the *API* is pure pay-as-you-go.)
6. **Pay with crypto.** USDC, USDT, SOL, ETH, BTC. No credit card needed. No KYC for normal usage.
7. **Fast.** ~50ms p50 response on the cached endpoints. Streaming pushes within seconds.
8. **Two delivery surfaces.** Same intelligence, available as a developer API *or* a zero-config Telegram bot.

---

## Pivot phrases (always-acceptable rephrasings)

When the literal phrase feels stale, pivot:

- "Real-time Twitter intelligence for crypto" → "live X signal for traders" / "the alpha layer for crypto twitter" / "the missing piece between CT and your sniper bot"
- "Detect contracts instantly" → "we read the address before you finish reading the tweet" / "every tweet, every contract, in seconds"
- "Credits never expire" → "buy once, use forever" / "no monthly burn, no expiry games"
- "10x cheaper" → "the price floor for real-time X data" / "1.1M credits for $4.99" / "cheapest crypto-aware X data on the market"
- "3-4x cheaper" (TG bot) → "the price floor for alpha routing" / "$15/mo for 25 KOLs streamed to your phone" / "cheapest white-label alpha bot on TG"
- "Pay with crypto" → "USDC, ETH, SOL, BTC accepted" / "natively crypto-native"

---

## Anti-positioning

Things we explicitly **don't** lean on:

- We don't sell ourselves as "the Twitter API" — that invites legal/compliance comparisons we don't want.
- We don't sell ourselves as "alternative to [X official API]" in our own copy. Let users discover that themselves.
- We don't shill specific tokens. SentinelCT is the spyglass, not the ship.
- We don't promise profits, returns, or alpha "calls". We deliver *information*. What users do with it is on them.
