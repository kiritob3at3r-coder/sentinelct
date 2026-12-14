# API Overview

> The marketing-side overview of the SentinelCT API. For technical reference, link to https://sentinel-ct.fun/docs.

---

## What it is

**SentinelCT API** is a real-time Twitter/X data service with crypto intelligence built in — at roughly **10x lower cost** than other real-time providers in this space. One key, email signup, 10,000 free credits, ship in under a minute.

It exposes:

- A **REST API** with 24+ endpoints covering profiles, tweets, search, lists, trends, replies, threads, followers, following, mentions, and media.
- A **WebSocket stream** for push delivery of new tweets from any account you watch.
- A **native MCP server** at `/mcp` so Claude Desktop, Claude Code, Cursor, Cline, Zed, and any other MCP client can call 12 typed X tools out of the box — OAuth 2.1 + PKCE, no glue code, no SDK.
- Built-in **contract detection** across Solana, Ethereum, Base, and BSC.
- Automatic **DexScreener enrichment** for every detected contract — name, symbol, price, market cap, liquidity, chain.
- **OCR on tweet images** so contract addresses pasted as screenshots aren't lost.

---

## Who it's for

- Crypto trading bot teams who need real-time signal feeding their execution layer
- Sniper bot operators who can't afford to be 5 seconds late
- Telegram / Discord bot builders who want to add Twitter alerts
- Crypto data teams backfilling profile and tweet datasets
- KOL trackers and OSINT researchers
- Anyone giving Claude (or any MCP-capable agent) Twitter superpowers in one paste

---

## Why it exists

Crypto trading bots, sniper bots, and alpha routing groups all need the same thing: fast, reliable, real-time tweets from X — with the contract addresses, chains, prices, and liquidity already attached. The other providers in this space charge several times more for the same data, and most of them don't understand crypto at the data layer. SentinelCT is the abstraction layer: one API key, one stream, every tweet, every contract — at the lowest unit cost on the market.

---

## What makes it different

| | SentinelCT API | Other real-time X data providers |
|---|---|---|
| Price (per million credits) | **~$4.55** at typical pack rate | **several times higher** |
| Crypto-aware (contract detection, DexScreener, OCR) | ✅ | rare / DIY |
| Real-time WebSocket push | ✅ | varies |
| Native MCP server (Claude, Cursor, Cline, Zed) | ✅ | ❌ |
| OAuth 2.1 + PKCE for AI agents | ✅ | ❌ |
| Email signup, instant API key | ✅ | varies |
| Pay with crypto, credits never expire | ✅ | rare |
| 10K free credits on signup | ✅ | varies |
| 24+ endpoints | ✅ | varies |

---

## Key public stats

- **~50ms** response time on cached endpoints
- **99.9%** uptime
- **24+** endpoints
- **10,000** free credits on signup
- **Solana, Ethereum, Base, BSC** auto contract detection
- **~$4.99 to $2,499** pricing packs, all pay-as-you-go, all non-expiring

> Re-verify against https://sentinel-ct.fun before quoting in copy.

---

## Where to send people

| Surface | Link |
|---|---|
| Marketing site | https://sentinel-ct.fun |
| Docs | https://sentinel-ct.fun/docs |
| OpenAPI JSON | https://sentinel-ct.fun/docs/openapi.json |
| FAQ | https://sentinel-ct.fun/faq |
| Sign up | https://sentinel-ct.fun/login |
| Support | support.sentinelct@gmail.com |
| Community | https://t.me/sentinelct |
