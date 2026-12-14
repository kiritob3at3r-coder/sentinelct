# Do Not Say — Insider Info Guardrail

> Read this BEFORE drafting any public copy. The product's edge depends on what we don't reveal.

This is the single most important file in the folder. Everything below is information that exists internally but **must never appear in tweets, threads, replies, blog posts, docs, screenshots, or any other public-facing material**.

If a piece of copy is on the fence, default to **not saying it**.

---

## ⛔ Hard bans — never disclose

### How the data is sourced
- ❌ "We use burner / unofficial / scraping accounts"
- ❌ "We hit Twitter's GraphQL endpoints directly"
- ❌ "We rotate `queryId`s when X breaks them"
- ❌ Any mention of specific X internal endpoint names, GraphQL operation names, or query hashes
- ❌ Number of accounts in the pool, account creation methods, account warm-up techniques
- ❌ Details about how we handle X's rate limits, account suspensions, or recovery
- ❌ "Reverse engineered from the X mobile/web app"
- ❌ **"No Twitter dev account"** / "no Twitter developer account" / "no dev account needed" — these phrases imply we are *not* using the official X API, which reads as a scraping admission. Twitter compliance teams flag this exact language.
- ❌ **"We built our own pipeline"** / "we built our own scraper" / "we scrape X" / "we scraped Twitter for 6 months" — same problem, even more direct.
- ❌ **"Owned cookies"** / "own cookies" / "owned proxy" / "rotating sessions" / "OAuth sandbox" — anything that names the infrastructure stack a scraper would use is flag-waving.
- ❌ **"Stop scraping, start streaming"** as an inversion / framing — even when the verb is aimed at the *reader*, putting "scrape" in our copy associates the brand with scraping.

✅ **Say instead:** "Real-time Twitter/X data API." "Built for crypto." "Streamed straight from X." "Email signup, instant API key." "Sign up with email, get 10K free credits, ship in under a minute." Lead with **what the customer gets** (speed, crypto features, low price), never with **what we did to get the data**. The output is what matters.

### Replying to X-API / Twitter-API conversations
- ❌ **Never reply to tweets that mention "X API", "Twitter API", "developer account", "API limits", "API costs", "API pricing", "OAuth", or any related compliance topic.** Replying to these threads puts the @sentinel_ct brand directly next to compliance bait — and Twitter's compliance team monitors these threads.
- ❌ Don't reply to news posts about X API changes, X API outages, X API pricing announcements, or XMCP/xurl rollouts.
- ❌ Don't reply to any developer venting about their dev account being rejected, suspended, or rate-limited.
- ✅ **Say instead:** Stay in the **crypto-native** lanes — sniper bots, alpha calls, missed runners, KOL drops, pump.fun launches, contract addresses, alpha groups, Telegram signal groups. That's where the customers are and that's where the brand is safe.

### Infrastructure
- ❌ Server provider, region, IP addresses, hostnames
- ❌ Database technology specifics (no "we use MongoDB", "Redis on the same host", etc.)
- ❌ Webshare, ProxyMesh, or any proxy provider name
- ❌ Specific proxy IPs, residential vs datacenter mix, sticky session details
- ❌ Polling intervals, fan-out architecture, queue sizes
- ❌ Internal service names (scraper, profileListener, dispatcher, enrichmentService, etc.)

✅ **Say instead:** "Low latency." "Built on a streaming pipeline." "Production-grade infrastructure."

### Cost basis & margins
- ❌ "It only costs us $X/month to run"
- ❌ "Our margin is X%"
- ❌ "We pay $X for proxies"
- ❌ Any internal pricing, contracts, or vendor relationships

✅ Pricing is public on the site. That's the only price that matters.

### Pricing comparisons (NEW — lead with these)
- ✅ **"~10x cheaper than the alternatives"** for the API
- ✅ **"3-4x cheaper than the alpha-routing bots most groups pay for"** for the TG bot
- ✅ Phrase the comparison generically — never name specific competitor products or quote their prices.
- ❌ Don't quote a specific competitor's price ("X charges $Y/mo"). Stay generic.
- ❌ Don't make falsifiable margin claims ("we pay $0.001/req"). The pricing is the customer-facing rate, full stop.

### Account pool & operational details
- ❌ How many burner X accounts we operate
- ❌ How we provision them, where we get them, how we cycle them
- ❌ Any indication that the service depends on accounts at all
- ❌ Behavior when accounts get rate-limited or suspended
- ❌ Manual interventions required to keep things running

### Internal data shapes
- ❌ MongoDB collection names (`tg_users`, `accounts`, `proxy_health`, `tracked_accounts`, etc.)
- ❌ Internal schema fields not exposed in the public API
- ❌ Internal credit-deduction logic, internal API keys, master keys
- ❌ Admin endpoints

### Customer data
- ❌ Specific user telegram IDs, X handles, wallet addresses, email addresses
- ❌ Specific subscription details for any individual customer
- ❌ "User X is paying us $Y/mo"
- ❌ Conversation snippets from support or DMs unless the user has publicly tweeted them first

### Roadmap that isn't shipped
- ❌ Promising features that don't exist yet ("coming next week"-style claims)
- ❌ Internal experiments, feature flags, A/B tests
- ❌ Half-built services that aren't on the public docs

✅ **Say instead:** "Stay tuned." "More soon." Or: ship it, then post about it.

---

## ⚠️ Soft warnings — be careful

### Comparisons to competitors
- ✅ Acceptable: "~10x cheaper than the alternatives" (API). "3-4x cheaper than the alpha-routing bots most groups pay for" (TG bot). "Faster for crypto signal use cases."
- ⚠️ Risky: naming specific competitors directly. Stay positive and lead on what we do well, not what they do badly.
- ❌ Never: making false or unverifiable claims about competitor pricing, uptime, or features.
- ❌ Never: comparing ourselves to "the official X API" by name in the same breath as our advantages — invites compliance scrutiny.

### Performance numbers
- ✅ Public numbers from the landing page are fair game: "50ms response", "99.9% uptime", "24+ endpoints", credit costs from the pricing page.
- ⚠️ Anything more specific (p99 latency, throughput, requests-per-second) should be checked against the live site first or skipped.
- ❌ Don't quote internal metrics or load tests.

### Tone — bold but not reckless
- ✅ Bold trader voice is fine on @sentinel_ct: "stop missing the meta", "alpha that hits before X surfaces it", etc.
- ❌ Don't promise profits, returns, "10x guaranteed", "this token will moon", or anything that looks like financial advice.
- ❌ Don't shill specific tokens. SentinelCT is the tool, not a token caller.

### Crypto compliance
- ❌ Don't claim to be a financial advisor, exchange, custodian, or licensed entity unless we are.
- ✅ Always frame the product as **information / signal / data** — what users do with it is on them.

### Telegram bot specifics
- ✅ Plans, prices, features from `tg-bot/pricing.md` (sourced from CLAUDE.md and the live `/plans` command) are public.
- ❌ Don't disclose user-specific limits, quotas, or back-end account routing logic.

---

## ✅ Always-safe topics

If you need a sanity check that something is OK to post, it's almost certainly fine if it's drawn from one of these:

1. **The live landing page** — https://sentinel-ct.fun
2. **The public docs** — https://sentinel-ct.fun/docs
3. **The public OpenAPI** — https://sentinel-ct.fun/docs/openapi.json
4. **The public FAQ** — https://sentinel-ct.fun/faq
5. **The public pricing packs** — https://sentinel-ct.fun/auth/packs
6. **The Telegram bot's own `/plans` and `/help` output**

If it's already on one of those pages, it's fair game. If it isn't, double-check before posting.

---

## The one-line test

Before hitting "Post", ask:

> *"If a competitor read this tweet, would they learn anything about how we operate that they didn't already know?"*

If yes → don't post it.
If no → ship it.
