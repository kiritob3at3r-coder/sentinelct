# Visuals

> Brand assets and a screenshot brief for marketing visuals.

---

## What's in here

| File | Purpose | Dimensions |
|---|---|---|
| `logo.svg` | Horizontal wordmark + icon (transparent bg) | 220×48 viewBox |
| `icon.svg` | Square brand icon (cyan signal/eye) | 40×40 viewBox |
| `apple-touch-icon.png` | iOS web clip icon (rendered from icon.svg) | 180×180 |
| `og-default.png` | Default OpenGraph card for the site | 1200×630 |
| `screenshots-todo.md` | Brief for the screenshots to commission | — |

> The website's `apple-touch-icon.png`, `favicon-32x32.png`, and `favicon.ico` were previously the **v0 AI logo** (left over from logo design). Fixed in April 2026 — all rendered from `icon.svg`. If anything visual on the site looks "off" again, check the favicons first.

---

## Brand colors

| Token | Hex | Usage |
|---|---|---|
| Cyan light | `#67e8f9` | Highlight / hover states |
| Cyan primary | `#22d3ee` | Primary brand accent (the "CT" in SentinelCT) |
| Cyan deep | `#0891b2` | Shadow / depth |
| Background dark | `#0d1117` | Dark mode background, icon background |
| Text light | `#e6edf3` | Primary text on dark bg |

The cyan gradient (`#67e8f9` → `#22d3ee` → `#06b6d4`) is the brand signature — it shows up in the logo, the icon's signal arcs, and the accent color across the site.

---

## Logo usage

### Do
- Use `logo.svg` (the wordmark) on light AND dark backgrounds — it's transparent
- Use `icon.svg` for square contexts (avatars, app icons, OG cards)
- Maintain ~16px clear-space around the wordmark
- Use the brand cyan as the accent color when a single accent is needed

### Don't
- Don't recolor the logo. The cyan gradient is the brand.
- Don't add shadows or strokes outside what's already in the SVG
- Don't stretch or skew the logo
- Don't put the logo on a busy background — use a solid dark or solid light bg
- Don't substitute system fonts for the wordmark — use the SVG

---

## Where each asset is used (live site)

| Surface | Asset |
|---|---|
| Header / nav bar | `logo.svg` |
| Browser favicon (32×32) | `favicon-32x32.png` (rendered from icon.svg) |
| Browser favicon (.ico) | `favicon.ico` (rendered from icon.svg) |
| iOS web clip | `apple-touch-icon.png` (180×180, rendered from icon.svg) |
| OpenGraph share card | `og-default.png` |
| X profile picture | `icon.svg` (square, dark bg) |
| Telegram profile picture | `icon.svg` (square, dark bg) |

---

## Generating new sized variants

If you need a new size of the icon, render it from `icon.svg` via sharp:

```bash
node -e "
const sharp = require('sharp');
sharp('icon.svg', { density: 600 })
  .resize(<WIDTH>, <HEIGHT>)
  .png()
  .toFile('output-<WIDTH>.png');
"
```

Always render from the SVG, never resize a smaller PNG up.

---

## What's NOT in here

- Real screenshots of the dashboard, the bot, or the API in action (see `screenshots-todo.md`)
- Founder photos
- Team photos
- Marketing video assets
- Animated GIFs of streaming alerts

The `screenshots-todo.md` file documents what visuals we still need.
