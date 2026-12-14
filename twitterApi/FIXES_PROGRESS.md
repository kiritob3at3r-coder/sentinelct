# Fixes Progress

## FIX 1: Social Media Thumbnail (og:image)
- [x] Generate OG image (1200x630px) at frontend/public/og-default.png
- [x] Update frontend/app/layout.jsx metadata with og:image + twitter card images
- [x] Articles use their own coverImage (handled by Next.js metadata inheritance)

## FIX 2: Admin SEO Page (/admin-panel/seo)
- [x] Create SiteSettings model (api/src/db/models/SiteSettings.js)
- [x] Create admin SEO route (api/src/routes/admin/seo.js) — GET/PUT + regenerate-sitemap
- [x] Mount route in api/src/index.js at /admin/dashboard/seo
- [x] Add to frontend/lib/admin.js (seo, updateSeo, regenerateSitemap)
- [x] Add nav item in frontend/app/admin-panel/layout.jsx (SEO with Search icon)
- [x] Create frontend/app/admin-panel/seo/page.jsx with:
  - Default meta title/description/OG image fields
  - Google/Bing verification codes
  - Custom <head> tags textarea
  - robots.txt editor
  - Regenerate sitemap button
  - Twitter card preview + Google search result preview

## FIX 3: Admin Wallets Page (/admin-panel/wallets)
- [x] Create admin wallets route (api/src/routes/admin/wallets.js) with:
  - GET /balances — live blockchain balances for EVM + SOL wallets
  - GET /stats — revenue aggregations (daily, by chain, by pack, summary)
  - GET /unswept — confirmed but unswept deposit addresses
  - POST /sweep — trigger manual sweep cycle
- [x] Export runCycle from sweepService for manual sweep
- [x] Mount route in api/src/index.js at /admin/dashboard/wallets
- [x] Add to frontend/lib/admin.js (walletBalances, walletStats, walletUnswept, walletSweep)
- [x] Add nav item in frontend/app/admin-panel/layout.jsx (Wallets with Wallet icon)
- [x] Create frontend/app/admin-panel/wallets/page.jsx with:
  - Total portfolio value card
  - Balance cards per chain/token
  - Revenue summary cards (today/week/month/all-time)
  - Extra stats (avg payment, conversion rate, total payments)
  - Revenue line chart (recharts AreaChart, last 30 days)
  - Revenue by chain donut chart (recharts PieChart)
  - Revenue by pack bar chart (recharts BarChart)
  - Unswept balances table with Sweep All button

## FIX 4: Sitemap + robots.txt
- [x] Update sitemap.xml generation — removed /login, /register; added /docs at 0.9; Redis caching
- [x] Update robots.txt — comprehensive Allow/Disallow rules including /v1/, auth pages
- [x] Integrate with admin SEO settings (custom robotsTxt from SiteSettings overrides default)
- [x] Sitemap cache clearable from admin SEO page "Regenerate Sitemap" button

## Files Created
- `scripts/generate-og-image.js` — SVG→PNG OG image generator
- `frontend/public/og-default.png` — 1200x630 social sharing image
- `api/src/db/models/SiteSettings.js` — MongoDB model for SEO settings
- `api/src/routes/admin/seo.js` — Admin SEO API routes
- `api/src/routes/admin/wallets.js` — Admin wallet/payment stats API routes
- `frontend/app/admin-panel/seo/page.jsx` — Admin SEO management page
- `frontend/app/admin-panel/wallets/page.jsx` — Admin wallets dashboard with charts

## Files Modified
- `frontend/app/layout.jsx` — Added og:image to openGraph and twitter metadata
- `frontend/lib/admin.js` — Added seo, wallet, and sweep API methods
- `frontend/app/admin-panel/layout.jsx` — Added Wallets and SEO nav items
- `api/src/index.js` — Mounted seo/wallets routes, updated sitemap/robots
- `api/src/services/sweepService.js` — Exported runCycle for manual sweep
