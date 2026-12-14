# Screenshots — Todo List

> What we still need to capture for marketing posts. Each item lists what to capture, why we need it, and any constraints.

---

## Capture environment

**Recommended setup:**

- **Telegram desktop**, dark mode, default theme
- **Browser:** Chrome or Firefox at 1440×900 viewport (laptop-natural)
- **Terminal:** dark theme (matches brand bg `#0d1117`), monospace font
- **Crop:** capture clean rectangles, no random window chrome unless intentional
- **Resolution:** retina / 2× wherever possible (X compresses, you want headroom)

**Tooling:**
- macOS: `Cmd+Shift+4` then space-bar for window-only capture, or `Cmd+Shift+5` for selection
- Linux: `flameshot`, `gnome-screenshot -a`, or `scrot -s`
- Browser DevTools: `Cmd+Shift+P` → "Capture full size screenshot"

**Privacy:** **never include real customer data, real telegram IDs, real X handles, real wallet addresses, or any internal admin output.** Use mock data, throwaway accounts, or freshly created test users.

---

## 🔴 Priority 1 — Need ASAP

### S1. TG bot — contract alert (single SOL contract)

**What:** A clean Telegram screenshot of a single tweet alert from `@sentinelCT_bot` (or a test bot using the same template) where the tweet contains one Solana contract address.

**Should show:**
- The tweet text
- The author handle and avatar
- The "🪙 Contract detected" block
- Symbol, price, MC, liquidity, chain
- The chart / tweet quick-action buttons

**Use it for:** the launch tweet, the "feature spotlight" thread, the landing page (eventually).

---

### S2. TG bot — multi-contract alert

**What:** Same as S1 but with a tweet that contains 3 contracts across 3 different chains (SOL/ETH/Base).

**Should show:**
- The 3 contract blocks rendered
- Different chain icons
- That the bot handles multiple contracts cleanly

**Use it for:** the "we detect across chains" feature spotlight.

---

### S3. TG bot — OCR follow-up alert

**What:** Two stacked screenshots: (1) the original tweet alert with an image attached and no contract detected, (2) the follow-up "🖼️ Contract detected in image" alert that lands a few seconds later.

**Should show:**
- The tweet text + image preview
- The OCR follow-up with the contract data

**Use it for:** the "we OCR JPEGs" thread, the "JPEG trick is dead" tweet.

---

### S4. TG bot — main menu

**What:** The main menu of `@sentinelCT_bot` after the user has activated the trial.

**Should show:**
- The trial status / plan badge
- The main menu buttons (Add Account, Settings, Plans, Help, etc.)

**Use it for:** the "getting started" thread, the "48h free trial" feature tweet.

---

### S5. Landing page hero (live screenshot)

**What:** A clean 1440-wide screenshot of the live `sentinel-ct.fun` hero section.

**Should show:**
- The full hero with the headline, sub-headline, CTA, and stat grid (50ms / 99.9% / 24+ endpoints / Crypto)
- No browser chrome unless intentional

**Use it for:** the launch tweet, blog posts, partner decks.

---

## 🟡 Priority 2 — Useful for content marketing

### S6. API docs page

**What:** A screenshot of `sentinel-ct.fun/docs` showing the endpoint catalog or one expanded endpoint.

**Use it for:** "we have 24+ endpoints" tweets, dev-audience threads.

---

### S7. cURL → JSON response (terminal)

**What:** A terminal screenshot showing a real `curl` to `/v1/user/info?username=elonmusk` and the formatted JSON response.

**Should show:**
- The full curl command
- The clean response (use `jq` for formatting)
- Use a public-figure handle so there's no privacy concern

**Use it for:** dev-audience tweets, "quick start" content.

---

### S8. WebSocket stream — live in terminal

**What:** A terminal showing a Node.js/Python script connected to the WebSocket stream, with 2-3 sample tweets streaming in (use a noisy public account like a news handle to ensure activity).

**Use it for:** "real-time streaming" thread, the launch thread.

---

### S9. TG bot — settings page

**What:** Settings menu showing the four delivery options: DM, Custom Bot, Group, Channel.

**Use it for:** "delivery options" feature spotlight, "white-label" thread for signal-group operators.

---

### S10. TG bot — custom bot connection flow

**What:** The "Connect My Bot" prompt where the user pastes a token from BotFather, plus a follow-up screen confirming it's connected.

**Use it for:** the "build a paid signal group" thread.

---

### S11. TG bot — group / channel routing in action

**What:** A custom bot (using a SentinelCT-connected token) sending an alert into a Telegram group where the bot's name shows up clearly.

**Use it for:** "white-label" content for signal group operators.

---

## 🟢 Priority 3 — Nice to have

### S12. TG bot — `/plans` output

**What:** The `/plans` command output showing the 5 tiers with prices.

**Use it for:** pricing-transparency posts.

---

### S13. Pricing page on the live site

**What:** Screenshot of the pricing section on `sentinel-ct.fun`, showing the credit packs and rate-limit ladder.

**Use it for:** monthly "pricing transparency" posts.

---

### S14. Mobile screenshots

**What:** Same as S1, S2, and S4 but captured on a mobile Telegram client (iOS or Android).

**Use it for:** showing the bot looks good on mobile (where most traders read it).

---

### S15. OG share card preview

**What:** Visual of a Twitter/Discord/Slack share card unfurling for `sentinel-ct.fun` (showing the og-default.png).

**Use it for:** "share us with your friends" content, partner pitches.

---

### S16. Code editor — minimal sniper bot

**What:** A clean code editor (VSCode dark mode) showing a 20-30 line working sniper bot prototype using the SentinelCT WebSocket. With syntax highlighting.

**Use it for:** dev threads, "build this in an hour" content, partner decks.

---

## What NOT to capture

- ❌ Real customer telegram IDs, X handles, wallet addresses, or transactions
- ❌ Internal admin commands (`/admin/*`, `/v1/monitor/*`)
- ❌ Mongo collection data (`tg_users`, `accounts`, `proxy_health`, etc.)
- ❌ Server IPs, hostnames, terminal prompts revealing the host
- ❌ Internal account pool details, burner accounts, rotation logic
- ❌ Anything that contradicts `messaging/do-not-say.md`

When in doubt, scrub the screenshot before posting:

1. Open it in any image editor
2. Black-bar over any handle, ID, address, or numeric value you didn't make up yourself
3. Save as a fresh PNG (don't keep the original alongside the redacted one)

---

## File naming convention

When you save a captured screenshot, drop it into `visuals/screenshots/` (create the folder when needed) with this naming:

```
s<NUMBER>-<short-slug>.png
```

Examples:
- `s1-tg-contract-sol.png`
- `s3-tg-ocr-followup.png`
- `s5-landing-hero.png`
- `s8-ws-stream-terminal.png`

That way the screenshots-todo.md numbering matches the filenames and you can find them instantly when writing copy.
