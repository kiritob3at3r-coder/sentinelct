# TG Bot Features

> Catalog of features in [@sentinelCT_bot](https://t.me/sentinelCT_bot). Each feature gets a headline + supporting paragraph + marketing one-liner.

---

## 1. Real-time tweet alerts

**Headline:** "Every tweet from the accounts you watch — pushed to Telegram in seconds."

The bot streams new tweets from any X account you tell it to track and pushes them to your Telegram within seconds of them landing. No polling delay, no "checked every 5 minutes" lag — straight from the firehose to your phone.

**One-liner:** "Push delivery, not refresh-and-pray."

---

## 2. Auto contract detection

**Headline:** "If there's a contract in the tweet, it's in the alert."

Every tweet flowing through the bot is auto-scanned for token contract addresses. Solana, Ethereum, Base, BSC — and inside known crypto URLs (pump.fun, dexscreener, birdeye, raydium, gmgn, jup.ag, etherscan, bscscan, basescan, solscan, arbiscan).

**One-liner:** "We read the CA for you. You just decide whether to ape."

---

## 3. DexScreener enrichment

**Headline:** "Symbol, price, market cap, liquidity — inline with every contract alert."

When a tweet drops a contract, the alert shows up with the token already looked up: `$SYMBOL` • Price • MC • Liquidity • Chain. No second app, no opening DexScreener in a new tab.

**One-liner:** "The CA, the chart, the size — all in one alert."

---

## 4. OCR on tweet images

**Headline:** "Even when the CA is a screenshot, we read it."

CT loves dropping addresses inside JPEGs to dodge bots. The bot OCRs every tweet image, runs the contract-detection pipeline on the extracted text, and sends a follow-up alert with any contract found. You don't lose alpha to image gymnastics.

**One-liner:** "Pasted as a JPEG? We see it anyway."

---

## 5. Track up to 500 accounts

**Headline:** "Watch one KOL or your entire whale list."

Plans scale from 10 (trial) to 500 (whale) tracked accounts. Add and remove any time from the bot menu.

**One-liner:** "From single-KOL stalker to whale-watching whale."

---

## 6. Four delivery destinations

**Headline:** "DM, group, channel, or your own custom bot."

You decide where alerts go:

- **DM** — straight to your Telegram inbox (default)
- **Group** — push alerts into a Telegram group you're an admin of
- **Channel** — broadcast alerts to a public/private channel
- **Custom bot** — connect your own Telegram bot token, alerts get sent *from your bot's username* with your own branding

**One-liner:** "Run a paid signal group? Plug in your own bot token. Alerts arrive from your brand."

---

## 7. Quick-action buttons on every alert

**Headline:** "Tap once to open the chart, the trade, or the original tweet."

Each contract alert has inline buttons: open the tweet on X, open the chart on DexScreener, view the contract on explorers, etc. No copy-pasting addresses across apps.

**One-liner:** "From alert to action in one tap."

---

## 8. Free 48-hour trial, no card

**Headline:** "10 accounts, 48 hours, zero commitment."

Hit "🚀 Start Free Trial" inside the bot. You get 10 tracked account slots for 48 hours — long enough to see real signal, decide if it fits, and pick a plan. No credit card, no email opt-in dance.

**One-liner:** "Try it for 48 hours. Decide for yourself."

---

## 9. Crypto-native payments

**Headline:** "Pay in USDC, USDT, SOL, ETH — direct from the bot."

Plan upgrades happen inside Telegram. Pick a plan, get a payment address, send the crypto, the bot upgrades you. No invoicing, no Stripe redirects, no card forms.

**One-liner:** "Pay in crypto. Live like crypto."

---

## 10. Plan management from the bot menu

**Headline:** "Upgrade, downgrade, check expiry — all from `/plans`."

Hit `/plans` (or the menu button) to see your current plan, your remaining time, and the upgrade/downgrade options. Change tier any time without leaving Telegram.

**One-liner:** "No dashboard, no admin panel — just `/plans`."

---

## 11. Targeted account muting / unmuting (per-tracked-account control)

**Headline:** "Pause noisy accounts without removing them from your list."

Some KOLs go quiet for a week, then spam 30 tweets in a day. Mute them individually for a few hours, hours, or until you flip them back on.

**One-liner:** "Mute the spammers, keep the snipers."

---

## 12. Group-friendly

**Headline:** "Add the bot to your group, link the chat once with `/link`, done."

Group admins can run `/link` once to bind alerts to that group chat. After that, every tweet alert lands in the group instead of DMs.

**One-liner:** "Your group becomes the trading desk."

---

## Feature one-liner library

For tweets:

- 📡 "Real-time tweet alerts on any X account"
- 🪙 "Contract detection on every tweet (SOL/ETH/Base/BSC)"
- 📊 "DexScreener data inline — symbol, price, MC, liquidity"
- 🖼️ "OCR on screenshots — we read CAs out of JPEGs"
- 🎯 "Track up to 500 accounts"
- 📨 "Send to DM, group, channel, or your own bot"
- ⚡ "Quick-action buttons on every alert"
- 🆓 "48-hour free trial, no card needed"
- 💸 "Pay in crypto (USDC, USDT, SOL, ETH)"
- 🎚️ "Mute noisy accounts without removing them"
- 🤝 "Group-friendly — `/link` and you're done"
