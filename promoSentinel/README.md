# promoSentinel — Marketing Reference for @sentinel_ct

Reference material for promoting **SentinelCT** via the official accounts:

- **Twitter / X:** [@sentinel_ct](https://x.com/sentinel_ct)
- **Telegram community:** [t.me/sentinelct](https://t.me/sentinelct)
- **Telegram bot:** [@sentinelCT_bot](https://t.me/sentinelCT_bot)
- **Website:** https://sentinel-ct.fun
- **Docs:** https://sentinel-ct.fun/docs
- **Support:** support.sentinelct@gmail.com

---

## What's in here

```
promoSentinel/
├── README.md                  ← you are here
├── links-and-handles.md       ← all official URLs in one place
│
├── messaging/                 ← positioning, voice, guardrails
│   ├── core-positioning.md    ← what we are, why we win
│   ├── value-props.md         ← the bullet points that matter
│   ├── elevator-pitches.md    ← 1-line / 1-paragraph / 1-page
│   ├── voice-and-tone.md      ← bold-trader vs professional-dev voice
│   └── do-not-say.md          ← ⚠️ insider info to keep secret
│
├── api/                       ← marketing material for the API product
│   ├── overview.md
│   ├── features.md
│   ├── pricing.md
│   ├── endpoints.md
│   ├── code-snippets.md
│   ├── use-cases.md
│   └── faq.md
│
├── tg-bot/                    ← marketing material for @sentinelCT_bot
│   ├── overview.md
│   ├── features.md
│   ├── pricing.md
│   ├── alert-examples.md
│   ├── use-cases.md
│   └── faq.md
│
├── tweets/                    ← ready-to-post tweet copy
│   ├── README.md
│   ├── launch-thread.md
│   ├── api-feature-tweets.md
│   ├── tg-bot-feature-tweets.md
│   ├── educational-threads.md
│   ├── trader-angles.md       ← bold/edgy CT voice
│   ├── developer-angles.md    ← professional/technical voice
│   ├── reply-templates.md
│   └── recurring-themes.md
│
└── visuals/                   ← brand assets + screenshot todo
    ├── README.md
    ├── screenshots-todo.md
    ├── logo.svg
    ├── icon.svg
    ├── og-default.png
    └── apple-touch-icon.png
```

---

## How to use this folder

1. **Before posting anything**, skim `messaging/do-not-say.md`. It lists information that must never appear in public copy. The product's edge depends on it.
2. **Pick a voice** based on the audience (`messaging/voice-and-tone.md`):
   - Trader/CT tone → for crypto twitter, the TG bot, alpha angles
   - Professional/dev tone → for the API, technical threads, B2B
3. **Pull copy from `tweets/`** — most files contain ready-to-paste text. Edit for the moment, but the structure is there.
4. **Cite verifiable claims only.** Stats live in `api/pricing.md`, `tg-bot/pricing.md`, and `messaging/value-props.md`. Everything in those files is taken from the public landing page or docs.

---

## Two product tracks

SentinelCT promotes **two distinct products** sharing one brand:

| Product | Audience | Folder | Voice |
|---|---|---|---|
| **Telegram Bot** ([@sentinelCT_bot](https://t.me/sentinelCT_bot)) | Crypto traders, snipers, alpha hunters, KOL stalkers | `tg-bot/` | Bold, crypto-native, CT |
| **REST/WebSocket API** (sentinel-ct.fun) | Developers, trading bot teams, data engineers, B2B | `api/` | Polished, technical, B2B |

Each product has its own pitch, pricing, and use cases. Cross-promotion between them is fine ("the bot you love is powered by the API you can build on") but the messaging tracks are separate.

---

## Update cadence

Re-verify pricing, rate limits, and stats every time the live site changes:

- Public pricing packs: `curl -s https://sentinel-ct.fun/auth/packs`
- Public OpenAPI: `curl -s https://sentinel-ct.fun/docs/openapi.json`
- Live FAQ: https://sentinel-ct.fun/faq

If anything in this folder drifts from the live site, **the live site wins**.
