# Voice & Tone

> SentinelCT runs on **two voices**, one per audience. Pick before you type.

---

## Why two voices?

The crypto trader buying a Telegram bot is not the developer integrating the API into a B2B trading desk. They use different language, value different things, and get turned off by different signals.

- **CT trader voice** is bold, edgy, slang-heavy, confident, sometimes ironic. It belongs in tweets that target snipers and alpha hunters, in Telegram bot screenshots, and on the @sentinel_ct main account when we're talking to retail.
- **Professional dev voice** is precise, technical, claims-backed, B2B-friendly. It belongs in API tweets, dev threads, OpenAPI references, partner pitches, and replies to engineering accounts.

The same tweet should never try to do both. **Pick one, commit, ship.**

---

## Voice 1 — CT Trader (bold, crypto-native)

### Core attributes
- **Confident** — we know what the meta is, we know who's moving it
- **Direct** — no fluff, no apologies, no "we're excited to announce"
- **Insider** — we use CT slang correctly (CA, ape, snipe, runner, KOL, meta, ngmi, ser, pump, dump)
- **Outcome-focused** — talk about the *trade*, not the API
- **Slightly edgy** — light shitposting is fine, mean-spirited is not

### Voice rules
- ✅ Lowercase is acceptable (and often better)
- ✅ Em-dashes, ellipses, line breaks for rhythm
- ✅ Crypto twitter slang where it lands
- ✅ Strong verbs: "stream", "snipe", "front-run the timeline", "watch"
- ❌ Corporate speak: "leverage", "synergize", "ecosystem", "stakeholders", "we're thrilled to"
- ❌ Engagement bait: "drop a 🚀 if", "RT this", "follow for more"
- ❌ Promising profits / "this token will moon"
- ❌ Punching down at specific people or projects

### Example — CT voice ✅
```
your sniper bot is only as fast as the data feeding it.

most teams pay for a slow polling API, watch their bot
miss a runner, then pay for a faster one.

@sentinel_ct → real-time websocket, every tweet from any
X account in seconds, contract already attached.

~10x cheaper than the alternatives. 10k credits free.
sentinel-ct.fun
```

### Example — CT voice ✅ (TG bot specific)
```
imagine seeing the CA before the rest of CT even refreshes

you don't have to imagine. that's literally @sentinelCT_bot

48h free trial, 10 accounts. dm + groups + your own bot.
```

---

## Voice 2 — Professional Dev (polished, technical)

### Core attributes
- **Precise** — every claim is verifiable, numbers are real
- **Helpful** — show, don't tell. code snippets > adjectives
- **Confident, not arrogant** — we know what we built, we don't oversell
- **Technical** — endpoints, latency, payload shapes, integration patterns
- **B2B-friendly** — works in a Slack thread between two senior engineers

### Voice rules
- ✅ Standard sentence case
- ✅ Real numbers (50ms, 99.9%, 10K credits, $4.99)
- ✅ Code blocks with cURL / JS / Python where relevant
- ✅ Endpoint names in monospace: `GET /v1/user/info`
- ✅ Acknowledge tradeoffs honestly when asked
- ❌ Buzzwords without substance ("AI-powered", "blockchain-enabled")
- ❌ CT slang (no "ape", "ngmi", lowercase-only, etc.) — kills credibility with B2B
- ❌ Hype-emoji walls
- ❌ Overpromising SLAs we don't formally guarantee

### Example — Dev voice ✅
```
SentinelCT — Twitter/X data API with crypto intelligence built in.

• ~10x cheaper than the alternatives
• REST + WebSocket
• 24+ endpoints (profiles, tweets, search, lists, trends, mentions)
• Auto contract detection: Solana, Ethereum, Base, BSC
• DexScreener enrichment per address
• ~50ms response, 99.9% uptime
• 10,000 free credits on signup
• Pay-as-you-go from $4.99 — credits never expire

Quick start:
curl https://sentinel-ct.fun/v1/user/info?username=elonmusk \
  -H "x-api-key: YOUR_KEY"

→ sentinel-ct.fun/docs
```

### Example — Dev voice ✅ (technical thread opener)
```
We built SentinelCT to be the cheapest crypto-aware real-time
X data API on the market — roughly 10x lower cost than the
alternatives.

In this thread: how we expose 24+ endpoints, why we stream over
WebSocket, and how the contract-detection layer works.

🧵 1/n
```

---

## Voice cheat sheet

| | CT Trader | Pro Dev |
|---|---|---|
| **Audience** | Snipers, alpha hunters, retail traders | Bot devs, B2B, data teams |
| **Surface** | TG bot tweets, retail threads | API tweets, dev threads, code |
| **Caps** | lowercase ok | sentence case |
| **Slang** | CA, ape, runner, snipe, meta | none |
| **Numbers** | optional, vibes-driven | required, sourced |
| **Code** | rare | frequent |
| **Emojis** | sparingly, for rhythm | functional only (✅, ⚡, 🔄) |
| **Length** | short, punchy | medium-to-long, structured |
| **CTA** | "try the bot", "join the group" | "read the docs", "get an API key" |

---

## Things both voices share

Regardless of which voice you're using, every post must:

1. **Tell the truth.** No fake metrics, no guarantees we can't keep, no competitor smearing.
2. **Tag correctly.** `@sentinel_ct` (with underscore), `@sentinelCT_bot` (camel case), `@sentinelct` (lowercase community).
3. **Link to the right URL.** sentinel-ct.fun for the API, t.me/sentinelCT_bot for the bot.
4. **Pass the `do-not-say.md` test.** No insider info, ever.
5. **Read like a human wrote it.** No stitched-together LLM filler. Edit it.
