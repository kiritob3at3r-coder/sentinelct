# Recurring Themes

> Repeatable content beats. Templates for posts that can be reused on a weekly or monthly cadence with fresh data.

---

## 1. "Spotted on CT this week" (weekly)

A weekly recap of interesting things SentinelCT helped surface, without naming specific customers or revealing customer data.

**Template:**
```
🛡️ spotted on CT this week:

• [N] new contracts detected across [chains]
• [observation about the meta]
• [an interesting KOL behavior pattern]
• [a tweet that performed well — quote it]

@sentinelCT_bot streams it all in real time.
t.me/sentinelCT_bot
```

**Source data:** safe to mention only aggregate numbers and publicly visible content. No customer-specific data.

---

## 2. "Feature spotlight" (2x/week)

One feature at a time. Rotate through the list in `tg-bot/features.md` and `api/features.md`.

**Template:**
```
🔦 feature spotlight: [FEATURE NAME]

[1 sentence what it does]

[1 sentence why it matters for traders/devs]

[Concrete example or screenshot]

→ [link]
```

**Rotation order (suggestion):**
- Week 1: Real-time streaming (API)
- Week 1: Contract detection (TG bot)
- Week 2: DexScreener enrichment (TG bot)
- Week 2: Search operators (API)
- Week 3: OCR on images (TG bot)
- Week 3: Bulk endpoints (API)
- Week 4: Custom bot delivery (TG bot)
- Week 4: WebSocket subscribe (API)
- ...

---

## 3. "FAQ Friday" (weekly, optional)

Answer one common question per week.

**Template:**
```
📚 FAQ Friday:

Q: [common question]

A: [clear answer in 1-2 short paragraphs]

More: sentinel-ct.fun/faq
```

**Source:** the FAQ files (`api/faq.md`, `tg-bot/faq.md`) have plenty of material.

---

## 4. "The 10K credit challenge" (monthly)

Encourage new signups by showing what they can build with the free credits.

**Template:**
```
🆓 the 10K free credit challenge:

10,000 credits = enough to:

• Look up ~555 X profiles
• OR fetch ~666 tweet detail records
• OR run a real test integration of any of the 24+
  endpoints

Sign up, get 10K, ship a prototype today.

→ sentinel-ct.fun
```

---

## 5. "Why we built this" (monthly, founder-voice)

A more personal post explaining the why. Use sparingly — once a month max.

**Template:**
```
🧵 a thread on why we built SentinelCT.

[1/] [the problem we kept hitting]
[2/] [what existing solutions got wrong]
[3/] [the insight that started SentinelCT]
[4/] [what we shipped]
[5/] [where we're going]
[6/] [call to action]
```

---

## 6. "Pricing transparency" (monthly)

Recap pricing in a friendly way. No hidden fees, no expiry games.

**Template:**
```
💰 SentinelCT pricing in one tweet:

🛠️ API
  Free: 10K credits, 30 req/min
  Packs: $4.99 → $2,499 (credits never expire)
  Pay in crypto

🤖 TG bot (@sentinelCT_bot)
  Trial: 10 accts, 48h, free
  Plans: $15 → $199/mo

That's it. No subscriptions in your inbox.
```

---

## 7. "Use case of the week" (weekly)

Pick one use case from `api/use-cases.md` or `tg-bot/use-cases.md` and tell the story.

**Template:**
```
🎯 use case of the week: [USE CASE TITLE]

The setup: [3 lines]

The result: [why it matters]

How to build it with SentinelCT: [1-2 sentences,
link to docs or bot]
```

---

## 8. "Endpoint of the week" (weekly, dev-voice)

Highlight one endpoint from `api/endpoints.md`.

**Template:**
```
🛠️ endpoint of the week: [ENDPOINT]

What it does: [1 sentence]

Example:
```bash
curl 'https://sentinel-ct.fun[ENDPOINT]?...' \
  -H 'x-api-key: KEY'
```

Use it for: [1-2 use cases]

→ sentinel-ct.fun/docs
```

---

## 9. "Stat of the week" (weekly)

Share one verifiable public stat.

**Templates:**
```
🔢 stat: ~50ms response on cached endpoints.

That's the kind of latency you need when your sniper
bot is racing the timeline.

→ sentinel-ct.fun
```

```
🔢 stat: 10,000 free credits on signup.

Enough to run a real integration test, not just a hello-world.

→ sentinel-ct.fun
```

```
🔢 stat: Credits never expire.

Every other API: "use it or lose it"
SentinelCT: buy once, burn forever.

→ sentinel-ct.fun
```

---

## 10. "Code snippet of the week" (weekly, dev-voice)

Pick one snippet from `api/code-snippets.md` and post it as a standalone tweet with context.

**Template:**
```
🛠️ Real-time tweet streaming, in 6 lines of JS:

```javascript
const ws = new WebSocket('wss://sentinel-ct.fun/v1/stream', {
  headers: { 'x-api-key': KEY }
});
ws.send({ action: 'subscribe', accounts: ['elonmusk'] });
ws.on('message', m => console.log(JSON.parse(m)));
```

Tweets land in your handler within seconds, with
contracts pre-attached.

→ sentinel-ct.fun
```

---

## 11. "Holiday / event timing"

Post-able beats around real-world events. Have these ready to drop.

| Trigger | Post angle |
|---|---|
| Major X downtime | "While X was down, here's what we caught the moment it came back" |
| New chain support announced | "Now detecting contracts on [chain]" |
| New endpoint shipped | "Just shipped: [endpoint]" |
| Major KOL gets followed by 100K in a week | "What that says about CT meta" |
| New crypto narrative trending | "Use SentinelCT to track [narrative] in real time" |

---

## 12. "Quote-tweet a CT meme/meta moment"

When CT is talking about latency, missing alpha, FOMO, sniper bots, OCR tricks, etc., quote-tweet the relevant post with a one-line addition that ties back to SentinelCT — without being cringe.

**Template:**
```
[A short, sincere line that builds on the original tweet]

[link or @sentinelCT_bot mention if it lands naturally]
```

Example:
```
> Original: "lost a bag because I was 10 seconds late"

10 seconds is the gap a real-time stream closes.
@sentinelCT_bot pushes the tweet AND the CA in
under 3.

t.me/sentinelCT_bot
```

---

## 13. "Behind the scenes" (monthly, vague)

Light-touch peeks at how the product works, **without revealing infra**.

**Template:**
```
🔧 behind the scenes:

[Surface-level fact about how the product works that's
already on the landing page or docs]

[Why it matters for users]

→ sentinel-ct.fun
```

⚠️ Re-read `messaging/do-not-say.md` before posting any "behind the scenes" content.

---

## 14. "Community shoutout" (occasional)

Acknowledge a builder who shipped something using SentinelCT (with their permission).

**Template:**
```
🛠️ shoutout to @[handle] for shipping [thing] using
SentinelCT.

[One line about what they built and why it's cool]

[Link if public]

If you're building on us, drop us a line — we love
to share.
```

---

## How to track what works

After posting a recurring theme, jot down the impressions / engagement / clicks in a private notes doc. After 4-6 weeks of data, double down on the top 2-3 themes and quietly drop the bottom 2-3.

The themes that ALWAYS work:
- Concrete code snippets (dev audience)
- Specific use cases (both audiences)
- Pricing transparency (both audiences)

The themes that USUALLY don't:
- "Behind the scenes" (too easy to leak insider info)
- "Founder-voice" posts (only work if you have an existing audience)
- "Holiday timing" (requires perfect timing)
