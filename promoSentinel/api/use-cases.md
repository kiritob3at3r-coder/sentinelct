# API Use Cases

> Concrete builds the SentinelCT API enables. Each use case is sized for a tweet, a thread post, or a mid-length blog. Pick the angle that fits the audience.

---

## 1. Sniper bot for crypto twitter

**The pitch:** Watch the KOLs that move your meta. The instant they tweet a contract address, your bot reads it, fetches the chart, runs your filters, and apes — all before the rest of CT has finished refreshing.

**Why SentinelCT:**
- WebSocket push delivery (~seconds latency, no polling)
- Auto contract detection (you don't write the regex)
- DexScreener data already attached (skip the second API call)
- OCR support — we read CAs out of screenshots, so the bot doesn't get fooled by JPEG-pasters

**Pseudocode:**
```javascript
ws.on('message', (m) => {
  const e = JSON.parse(m);
  if (!e.tweet?.crypto?.hasContract) return;

  for (const c of e.tweet.crypto.contracts) {
    if (c.liquidity > 50_000 && c.marketCap < 5_000_000) {
      placeBuy(c.address, c.chain, BUY_SIZE);
    }
  }
});
```

---

## 2. Telegram alert bot for your trading group

**The pitch:** Ship Twitter signals to your private TG group at the lowest cost on the market. SentinelCT streams the tweets, your bot formats them and pushes to the group chat.

**Why SentinelCT:**
- ~10x cheaper than the alternatives — your group's tooling cost stays predictable
- One API key, real-time stream means alerts hit your group within seconds
- Crypto enrichment means your alerts already include CA, chain, MC, liquidity
- Use the API to feed your own TG bot, or just point users at [@sentinelCT_bot](https://t.me/sentinelCT_bot)

---

## 3. Discord webhook bot for a project community

**The pitch:** Push every tweet from the project's official handle (and the founders' handles) into a Discord channel. Add filters: only show tweets that mention contracts, or only tweets above N likes.

**Why SentinelCT:**
- Discord webhooks are 5 lines of code
- Search operators let you filter on the API side, not the bot side
- Trends endpoint lets you also push "what's trending right now" daily

---

## 4. KOL tracking dashboard

**The pitch:** A web dashboard listing your favorite 50 crypto KOLs, their last tweet, their last contract drop, their follower count this week, and a leaderboard of who's been most active.

**Why SentinelCT:**
- `/v1/user/info` for profile + follower count
- `/v1/user/last_tweets` for recent activity
- WebSocket stream for live updates
- Bulk endpoints (`/v1/user/batch`) to backfill 50 profiles in one request

---

## 5. Backfill a research dataset

**The pitch:** You're researching a meta (memecoins, AI agents, restaking, whatever). You need every tweet from 200 accounts over the last 2 weeks, joined with profile metadata, contract mentions extracted, and DexScreener prices attached.

**Why SentinelCT:**
- `POST /v1/user/batch` for the 200 profiles in one shot
- `GET /v1/user/last_tweets` paginated for each account's history
- Contract detection runs on every tweet automatically
- Pay-as-you-go credits = predictable cost, no monthly subscription

---

## 6. Mention monitoring for a crypto project

**The pitch:** A founder wants to know every time their project's name (or token symbol) gets mentioned on X. Volume, sentiment-ish, who said it, what they linked to.

**Why SentinelCT:**
- `/v1/search/tweets` with `min_faves:` filters out the noise
- `/v1/user/mentions` for direct mentions
- WebSocket can push real-time matches
- Cron the search every hour, alert on spikes

---

## 7. Quote / retweet tree analysis

**The pitch:** When a major tweet drops, you want to see who quoted it, who retweeted it, and the network shape of the engagement.

**Why SentinelCT:**
- `/v1/tweet/quotes` returns the quote-tweet thread
- `/v1/tweet/replies` returns the reply tree
- `/v1/tweet/thread` expands a full thread including author replies

---

## 8. Trending narrative dashboard

**The pitch:** Show the live X trends globally and per region, alongside the top tweets for each trend in real time.

**Why SentinelCT:**
- `/v1/trends` returns live trending topics
- `/v1/search/tweets?q=<trend>&min_faves:1000` for the top tweets per trend
- Refresh every few minutes for a near-live UI

---

## 9. Power your own Twitter alerts SaaS

**The pitch:** You want to build the next Twitter alerting SaaS — for crypto, for OSINT, for VCs, for whoever. SentinelCT is the data layer underneath.

**Why SentinelCT:**
- 24+ endpoints cover every shape your SaaS needs
- WebSocket stream means you don't have to build the streaming layer
- Crypto enrichment is a free differentiator if you target crypto verticals
- No revenue share, no per-user fees — you pay for credits, your business model is yours

---

## 10. Wallet ↔ Twitter linker

**The pitch:** Build a tool that maps wallets to the Twitter accounts that promoted them. Track which KOLs shilled which contracts, and how those contracts performed afterwards.

**Why SentinelCT:**
- WebSocket stream gives you (KOL, contract, timestamp) tuples for free
- DexScreener enrichment gives you the price at the moment of the shill
- Cross-reference with on-chain data → KOL performance leaderboard

---

## Use case → endpoint cheat sheet

| Use case | Primary endpoints |
|---|---|
| Sniper bot | `/v1/stream` (WS) |
| TG / Discord alerts | `/v1/stream` (WS), `/v1/user/info` |
| KOL dashboard | `/v1/user/batch`, `/v1/user/last_tweets`, `/v1/stream` |
| Dataset backfill | `/v1/user/batch`, `/v1/user/last_tweets`, `/v1/tweet/batch` |
| Mention monitoring | `/v1/search/tweets`, `/v1/user/mentions` |
| Quote/reply analysis | `/v1/tweet/quotes`, `/v1/tweet/replies`, `/v1/tweet/thread` |
| Trends dashboard | `/v1/trends`, `/v1/search/tweets` |
| Wallet ↔ Twitter linker | `/v1/stream` (WS), DexScreener enrichment |
