# Value Props

> The bullet points that matter. Reuse these verbatim or remix them — they're all sourced from the live landing page, public docs, or `/plans` output.

---

## Headline value prop

**Real-time Twitter intelligence for crypto — at ~10x lower cost than the alternatives.**
Monitor any account. Detect token contracts instantly. Credits never expire.

---

## The 4-bullet hero pitch (works in any tweet)

- 💰 **~10x cheaper** than other real-time X data APIs on the market
- 🔄 **Real-time WebSocket streaming** — push delivery, not polling
- 🪙 **Auto contract detection** — Solana, Ethereum, Base, BSC + DexScreener enrichment
- 💸 **Pay with crypto** — USDC, USDT, SOL, ETH, BTC. Credits never expire

> Drop-in fifth bullet when the audience is dev/AI-tooling:
> - 🤖 **Native MCP server** — plug straight into Claude, Cursor, Cline, Zed in one paste

---

## The 3-pillar "why" (for longer-form posts)

### 1. ~10x cheaper than the alternatives
Pay-as-you-go credit packs starting at $4.99 — that's **over 1 million credits** at the entry tier, scaling to 660 million credits at the top. Most data APIs in this space charge several times more for the same throughput. SentinelCT is the price floor for real-time X data with crypto intelligence baked in.

### 2. Crypto-native by design
Every tweet is auto-scanned for contract addresses across Solana, Ethereum, Base, and BSC. Found contracts are enriched in real time with DexScreener data — name, symbol, price, market cap, liquidity, chain. We even OCR contract addresses out of screenshots and images.

### 3. Built for speed
WebSocket streams push tweets within seconds of them landing on X. Cached endpoints respond in ~50ms. The whole pipeline is built for snipers and trading bots — not for CSV exports.

### 4. Agent-ready out of the box
SentinelCT ships a **native MCP server** at `https://sentinel-ct.fun/mcp` — the open standard Anthropic created so AI agents can call external tools natively. Claude Desktop, Claude Code, Cursor, Cline, Zed, Continue, and any other MCP-compatible client get **12 typed X tools** in one paste, behind OAuth 2.1 + PKCE. No SDK to install, no function schemas to write, no prompt-engineered tool descriptions. Same API key, same credits, same crypto-aware enrichment — just consumed by an agent instead of a curl script.

---

## Public stats from the landing page

> Re-verify periodically against https://sentinel-ct.fun before quoting.

| Metric | Value | Where it shows |
|---|---|---|
| Response time | **~50ms** | Hero stats |
| Uptime | **99.9%** | Hero stats |
| Endpoints | **24+** | Hero stats |
| Free credits on signup | **10,000** | Signup CTA |
| Supported chains | **Solana, Ethereum, Base, BSC** | Features section |
| Payment methods | **Crypto (USDC, USDT, SOL, ETH, BTC)** | Pricing section |

---

## Public credit costs (API)

| Action | Credits |
|---|---|
| User profile lookup | 18 |
| Tweet detail | 15 |
| Followers / following page | 15 |
| Trends | 15 |
| Search results | 15 (minimum) |
| Streaming events | included with stream subscription |

> Source: https://sentinel-ct.fun (pricing section). Re-verify before quoting in marketing copy.

---

## Public pricing packs (API)

| Pack | Price | Credits |
|---|---:|---:|
| Starter | $4.99 | 1,100,000 |
| Pro | $24.99 | 5,500,000 |
| Power | $49.99 | 11,000,000 |
| Scale | $99.99 | 22,000,000 |
| Growth | $249.99 | 55,000,000 |
| Business | $499.99 | 110,000,000 |
| Enterprise | $1,249.99 | 275,000,000 |
| Whale | $2,499.99 | 660,000,000 |

> Source: `curl -s https://sentinel-ct.fun/auth/packs`. Pack labels above are illustrative — match the live names if you quote them in marketing copy.

**Credits never expire.** Buy once, burn down at your own pace.

---

## Rate limits by lifetime spend (API)

> Higher tiers unlock automatically as you spend.

| Lifetime spend | Rate limit |
|---|---|
| Free | 30 req/min |
| $5+ | 60 req/min |
| $50+ | 100 req/min |
| $100+ | 150 req/min |
| $250+ | 300 req/min |
| $500+ | 500 req/min |
| $1,250+ | 1,000 req/min |
| $2,500+ | 2,000 req/min |

---

## TG bot value props (separate from API)

The Telegram bot sells on a different axis. See `tg-bot/pricing.md` for the plans, but the bullets that matter:

- 💰 **3-4x cheaper** than the alpha-routing bots most TG groups pay for
- 📡 **Real-time alerts** — get tweets pushed to Telegram within seconds
- 🪙 **Contract addresses included** — every alert with a token shows the CA, chain, price, market cap, liquidity
- 🎯 **Track any account** — KOLs, projects, influencers, whoever moves your meta
- 🤖 **Use your own bot or ours** — DM, your custom bot, or your group/channel
- 🆓 **Free trial: 10 tracked accounts for 48 hours** — no card, no commitment
- 💸 **Plans from $15/mo** — pay in crypto

---

## Anti-claims (things we DON'T say)

- ❌ "Make money with crypto twitter"
- ❌ "Profit guaranteed" / "10x your portfolio"
- ❌ "We're an alternative to [official competitor]"
- ❌ "Our infrastructure is X / Y / Z" (no internals — see `do-not-say.md`)
- ❌ "Built on [proxy provider name]"
- ❌ Anything about how the data is sourced

---

## One-liner library (drop into any tweet)

- "Every tweet. Every contract. In seconds."
- "Stop refreshing CT. Start streaming it."
- "The alpha layer between crypto twitter and your sniper bot."
- "Real-time X signal. Crypto-native. No approval."
- "Buy once, burn forever. Credits don't expire."
- "Your sniper bot is only as fast as the data feeding it."
- "We read the contract before you finish reading the tweet."
- "From tweet to trade — in under 3 seconds."
- "Twitter intelligence, with the contract attached."
- "The X data feed built for snipers, not for spreadsheets."
- "Plug SentinelCT into Claude in 30 seconds. No glue code."
- "12 X tools, OAuth 2.1, zero integration code. Your agent just got Twitter superpowers."
- "The first crypto-aware MCP server. Contracts, prices, liquidity included by default."
