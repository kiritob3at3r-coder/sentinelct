# TG Bot Alert Examples

> Mock-up examples of what an actual alert from [@sentinelCT_bot](https://t.me/sentinelCT_bot) looks like in Telegram. Use these in tweets, threads, and screenshots-todo briefs to designers.

---

## Example 1 — Plain tweet (no contract)

```
🐦 New tweet from @elonmusk
─────────────────────────────
Doge

[🔗 Open tweet on X]
```

---

## Example 2 — Tweet with one Solana contract

```
🐦 New tweet from @memesniper
─────────────────────────────
new runner just launched, 100k MC
sol contract:
9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PYmqXYz

🪙 Contract detected
   $RUNNER • Solana
   💵  $0.000234
   📊  MC  $187,234
   💧  Liq $48,910

[📈 Chart] [🔗 Tweet]
```

---

## Example 3 — Tweet with an Ethereum contract via URL

```
🐦 New tweet from @ethdeveloper
─────────────────────────────
just shipped this new memecoin
dexscreener.com/ethereum/0xabc...def

🪙 Contract detected
   $PEPE2 • Ethereum
   💵  $0.0000123
   📊  MC  $4,201,337
   💧  Liq $612,000

[📈 Chart] [🔗 Tweet]
```

---

## Example 4 — Tweet with multiple contracts

```
🐦 New tweet from @whalewatcher
─────────────────────────────
my top 3 picks for the week
1) sol: 9xQeWvG...mqXYz
2) base: 0xa1b2c3...
3) eth: 0xdeadbeef...

🪙 Contracts detected (3)

   $WIF1 • Solana
   $0.0009 • MC $1.2M • Liq $200K

   $BASEDOG • Base
   $0.012 • MC $890K • Liq $145K

   $PEPEMK2 • Ethereum
   $0.0000089 • MC $4.4M • Liq $612K

[📈 Chart 1] [📈 Chart 2] [📈 Chart 3] [🔗 Tweet]
```

---

## Example 5 — OCR follow-up alert

The bot first sends the tweet itself with no contract attached. Then, a few seconds later, after OCR'ing the image:

**First alert:**
```
🐦 New tweet from @stealthchef
─────────────────────────────
new gem dropping in 5

[image attached]

[🔗 Open tweet on X]
```

**Follow-up alert (OCR-detected):**
```
🖼️ Contract detected in image
─────────────────────────────
From @stealthchef's last tweet

   $STEALTH • Solana
   💵  $0.00041
   📊  MC  $329,455
   💧  Liq $87,213

[📈 Chart] [🔗 Original tweet]
```

---

## Example 6 — Quoted tweet

```
🐦 New tweet from @vc_chad
─────────────────────────────
this aged badly

   ↳ @somefounder · 2 weeks ago
   "trust me bro, this token will 100x"

[🔗 Open tweet on X]
```

---

## Example 7 — Custom bot delivery (group)

When the user has connected their own bot token and added it to a group chat:

```
[Sent from @YourAlphaBot to "Crypto Alpha VIP"]

🐦 New tweet from @kingsniper
─────────────────────────────
fresh launch on raydium
raydium.io/swap/?inputMint=...

🪙 Contract detected
   $KING • Solana
   💵  $0.0017
   📊  MC  $1.8M
   💧  Liq $312K

[📈 Chart] [🔗 Tweet]
```

The alert is identical except it's branded with the user's own bot name in Telegram, not @sentinelCT_bot.

---

## Example 8 — Trial activation

When a brand-new user hits "🚀 Start Free Trial":

```
✅ Trial activated!

You have 48 hours to try @sentinelCT_bot.
You can track up to 10 accounts.

To add an account: tap "➕ Add Account" below.

[➕ Add Account] [⚙️ Settings] [📊 Plans]
```

---

## Example 9 — Trial expiry warning

12 hours before expiry:

```
⚠️ Trial expires in 12 hours

Your free trial of @sentinelCT_bot ends soon.
After that, alerts will pause until you upgrade.

Pick a plan to keep going:
• 🚀 Starter — 25 accts — $15/mo
• 🎯 Hunter — 75 accts — $45/mo
• 🌟 Alpha — 200 accts — $99/mo
• 🐋 Whale — 500 accts — $199/mo

[💸 Upgrade]
```

---

## Notes for the designer

When commissioning real screenshots (see `visuals/screenshots-todo.md`):

- **Do** show real-looking handles and tickers, but make them up — never use a real customer's data without explicit permission
- **Do** use realistic price/MC/liquidity numbers (don't put $1B MC on a memecoin)
- **Do** capture in Telegram dark mode — matches the brand color palette (`#0d1117` bg, `#22d3ee` accent)
- **Don't** show any internal admin commands, debug output, or developer-only menus
- **Don't** show any real customer Telegram IDs, X handles, or wallet addresses
