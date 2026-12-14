# Content & Feature Progress Tracker

## Phase 1: Article/Blog System
- [x] Article Mongoose model (api/src/db/models/Article.js)
- [x] Article API routes (api/src/routes/articles.js)
- [x] Admin article routes (api/src/routes/admin/articles.js)
- [x] Mount routes in index.js
- [x] Install react-quill-new in frontend
- [x] Admin articles page (frontend/app/admin-panel/articles/page.jsx)
- [x] Add Articles nav item to admin layout
- [x] Public blog listing page (frontend/app/blog/page.jsx)
- [x] Public article page (frontend/app/blog/[slug]/page.jsx)
- [x] Add admin.js article methods

## Phase 2: Write 20 Articles
- [x] Article seed script (api/src/scripts/seedArticles.js)
- [x] 20 articles written and seeded

## Phase 3: Registration Password Fix
- [x] Register page — confirm password + show/hide toggle
- [x] Settings page — confirm password + show/hide toggle
- [x] Reset password page — show/hide toggle

## Phase 4: Landing Page + Docs Completeness
- [x] Landing page updates (Blog, FAQ links in nav, 24/7 support mention in footer)
- [x] Footer legal links on landing page

## Phase 5: Legal Pages + GDPR
- [x] Terms of Service page (frontend/app/terms/page.jsx)
- [x] Privacy Policy page (frontend/app/privacy/page.jsx)
- [x] Cookie Policy page (frontend/app/cookies/page.jsx)
- [x] GDPR Cookie Banner component (frontend/components/cookie-banner.jsx)
- [x] Cookie Banner added to root layout
- [x] Footer links on all public pages (landing, blog, blog/[slug], faq, terms, privacy, cookies)

## Phase 6: Full SEO Optimization
- [x] Sitemap.xml (auto-generated API endpoint with article slugs)
- [x] Robots.txt (API endpoint with proper disallows)
- [x] Global metadata in layout.jsx (OG, Twitter card, metadataBase, robots)
- [x] Per-page metadata (blog, faq, terms, privacy, cookies, blog/[slug])
- [x] JSON-LD structured data on articles (blog/[slug])

## Phase 7: Testing & Verification
- [x] Grep frontend/app for "scraping", "burner" — zero results in user-facing pages
- [x] Grep for "GraphQL", "Twitter Lists" — zero results in frontend source
- [x] Admin panel label "Pending Scrapes" renamed to "Pending Requests"
