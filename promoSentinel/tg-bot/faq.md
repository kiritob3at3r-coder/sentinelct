# TG Bot FAQ

> Marketing-side FAQ for [@sentinelCT_bot](https://t.me/sentinelCT_bot). Re-verify against the live bot's `/help` and `/plans` output before publishing.

---

## Getting started

### What is @sentinelCT_bot?

It's a Telegram bot that watches X accounts you choose and pushes their tweets to you in Telegram within seconds — already enriched with token contract addresses, chain, price, market cap, and liquidity.

### How do I start?

1. Open https://t.me/sentinelCT_bot
2. Hit `Start`
3. Tap "🚀 Start Free Trial"
4. Add the X accounts you want to track
5. Done — alerts will arrive as those accounts tweet

### Do I need a credit card?

**No.** The free trial requires nothing. Paid plans are paid in crypto.

### How long is the free trial?

**48 hours**, **10 tracked accounts**, one-time per Telegram account.

---

## Plans & payment

### How much does it cost?

| Plan | Accounts | Price |
|---|---:|---:|
| 🆓 Trial | 10 | Free (48h) |
| 🚀 Starter | 25 | $15/mo |
| 🎯 Hunter | 75 | $45/mo |
| 🌟 Alpha | 200 | $99/mo |
| 🐋 Whale | 500 | $199/mo |

### How do I pay?

In crypto: USDC, USDT, SOL, ETH (and other major chains supported in the bot's payment flow). Hit `/plans` inside the bot, pick a tier, get a deposit address, send the payment.

### Are there refunds?

Try the free trial first. Once you've upgraded, plan changes happen on the next cycle. For specific issues contact support.sentinelct@gmail.com.

### Can I downgrade?

Yes — switch tier any time from `/plans` inside the bot.

### What happens when my plan expires?

Alerts pause. Your tracked-account list is preserved so you can resume by upgrading.

---

## Features

### What chains does contract detection support?

**Solana, Ethereum, Base, BSC.** Detection works on raw addresses in tweet text, addresses inside known crypto URLs (pump.fun, dexscreener, birdeye, raydium, defined.fi, etherscan, bscscan, basescan, solscan, arbiscan, gmgn, jup.ag), and addresses inside tweet images via OCR.

### What does each contract alert show?

- Token symbol
- Token name (when available)
- Chain (Solana / Ethereum / Base / BSC)
- Price in USD
- Market cap
- Liquidity
- Quick-action buttons to open the chart and the original tweet

### Does it OCR images?

**Yes.** If a tweet has an image and the bot doesn't find a contract in the text, it'll OCR the image and run the contract-detection pipeline on the extracted text. If a CA is found, you'll get a follow-up alert.

### How fast are the alerts?

Tweets land in your Telegram **within seconds** of being posted on X.

### Can I track any X account?

Yes — any public X account. The bot will only return tweets the source account has made public.

### Can I track tweets from a specific list?

Currently the bot tracks accounts directly. List-based tracking is on the API side (see `api/endpoints.md`).

---

## Delivery & customization

### Can alerts go to a group instead of my DM?

Yes. Add the bot to your group, then run `/link` from inside that group as an admin. Alerts will start arriving in the group instead of your DM.

### Can I use my own bot for alerts?

**Yes** — connect a custom bot token from Settings → Connect My Bot. Alerts will be sent from *your* bot's username instead of @sentinelCT_bot. Perfect for paid signal groups and white-label deployments.

### Can alerts go to a Telegram channel?

Yes — add the bot (or your custom bot) as an admin of the channel and link the chat.

### Can I mute a specific account temporarily?

Yes — per-account mute / unmute is available from the bot menu.

### Can I filter alerts by keyword?

Tracking is per-account. For keyword-level filtering inside your custom signal group, the API is the right surface.

---

## Troubleshooting

### I'm not getting alerts. What's wrong?

Check, in order:
1. Is your plan active? Hit `/plans` and look at the expiry.
2. Is the account you're tracking actually tweeting? Open their X profile.
3. Is the bot blocked or kicked from your group/channel?
4. If you're using a custom bot, is the token still valid?

If all of the above check out, contact support.sentinelct@gmail.com.

### My custom bot stopped sending alerts.

Most likely causes: token revoked in BotFather, bot kicked from the chat, or admin permissions removed. Reconnect your bot from Settings → Connect My Bot.

### I tracked an account but no tweets are showing up.

The bot streams **new** tweets going forward — it doesn't backfill historical tweets. Wait for the account to tweet again.

### I see the tweet but the contract isn't detected.

Either the contract address is on a chain we don't currently support, or the tweet doesn't actually contain a parseable address. If you think there's a missed contract, contact support.

---

## Privacy & compliance

### Do you store my chats?

The bot stores your tracked-account list, your plan status, and the minimum needed to deliver alerts. We don't read or store your other Telegram conversations.

### Is this affiliated with Telegram or X?

No. SentinelCT is an independent service.

### Is this financial advice?

**No.** SentinelCT delivers public information from X. Trading decisions are entirely yours.

### Where do I get support?

- Email: **support.sentinelct@gmail.com**
- Community: **https://t.me/sentinelct**
- Bot: **https://t.me/sentinelCT_bot** → `/help`
