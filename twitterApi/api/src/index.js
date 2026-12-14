require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });

// Startup safety checks
const _jwtSecret = process.env.JWT_SECRET;
if (!_jwtSecret || _jwtSecret === 'sentinelct_jwt_secret_change_in_production') {
  console.error('[FATAL] JWT_SECRET is not set or uses the insecure default. Set a strong random value in .env');
  process.exit(1);
}

const cluster = require('cluster');
const NUM_WORKERS = parseInt(process.env.API_WORKERS || '8', 10);

if (cluster.isPrimary) {
  console.log(`[Cluster] Primary ${process.pid} starting ${NUM_WORKERS} workers`);

  for (let i = 0; i < NUM_WORKERS; i++) {
    cluster.fork();
  }

  cluster.on('exit', (worker, code, signal) => {
    console.log(`[Cluster] Worker ${worker.process.pid} died (${signal || code}). Restarting...`);
    cluster.fork();
  });

  // Forward SIGTERM to all workers for graceful shutdown
  process.on('SIGTERM', () => {
    console.log('[Cluster] Primary received SIGTERM, forwarding to workers...');
    for (const id in cluster.workers) {
      cluster.workers[id].process.kill('SIGTERM');
    }
  });

  // Primary does nothing else — workers handle all requests
} else {

// === Everything below runs in each worker ===
console.log(`[Cluster] Worker ${process.pid} started (id: ${cluster.worker.id})`);

const path = require('path');
const express = require('express');
const http = require('http');
const compression = require('compression');
const Redis = require('ioredis');
const config = require('./config');
const { connectDB } = require('./db/connection');
const corsMiddleware = require('./middleware/cors');
const { apiKeyAuth, adminAuth, jwtAdminAuth } = require('./middleware/auth');
const { rateLimitMiddleware } = require('./middleware/rateLimiter');
const { creditCheck } = require('./middleware/creditCheck');
const { ipRateLimit, abuseDetector } = require('./middleware/abuse');
const { validateParams } = require('./middleware/validate');
const { burstLimiter } = require('./middleware/burstLimiter');
const { requestLogger } = require('./middleware/requestLogger');
const { errorLogger } = require('./middleware/errorLogger');
const { setupWebSocket } = require('./ws/streamServer');
const swaggerSpec = require('./docs/swagger');
const log = require('./utils/logger');

// Route imports
const userRoutes = require('./routes/v1/user');
const tweetRoutes = require('./routes/v1/tweet');
const searchRoutes = require('./routes/v1/search');
const listRoutes = require('./routes/v1/list');
const trendRoutes = require('./routes/v1/trend');
const monitorRoutes = require('./routes/v1/monitor');
const authRoutes = require('./routes/auth');
const paymentRoutes = require('./routes/payment');
const paymentMonitor = require('./services/paymentMonitor');
const sweepService = require('./services/sweepService');
const priceService = require('./services/priceService');
const paymentService = require('./services/paymentService');
const adminKeyRoutes = require('./routes/admin/keys');
const adminUsageRoutes = require('./routes/admin/usage');
const adminHealthRoutes = require('./routes/admin/health');
const adminPromoRoutes = require('./routes/admin/promo');
const adminTicketRoutes = require('./routes/admin/tickets');
const adminDashboardRoutes = require('./routes/admin/dashboard');
const adminPackRoutes = require('./routes/admin/packs');
const adminArticleRoutes = require('./routes/admin/articles');
const adminSeoRoutes = require('./routes/admin/seo');
const adminWalletRoutes = require('./routes/admin/wallets');
const adminTelegramRoutes = require('./routes/admin/telegram');
const articleRoutes = require('./routes/articles');
const packService = require('./services/packService');
const ticketRoutes = require('./routes/tickets');
const trackRoutes = require('./routes/track');
const { createMcpRouter } = require('./mcp');
const { createOAuthRouter } = require('./oauth');
const { protectedResource, authorizationServer } = require('./oauth/wellKnown');

const app = express();

app.disable('x-powered-by');

// ── Global middleware ─────────────────────────────────────────────────

// CORS: restricted for /auth/* and /admin/*, open for everything else
app.use(corsMiddleware);

// Serve static assets (logo, icons)
app.use(express.static(path.join(__dirname, '../public'), { maxAge: '1d' }));

// Gzip compression for JSON responses >1KB
app.use(compression({
  filter: (req, res) => {
    if (req.headers['x-no-compression']) return false;
    return compression.filter(req, res);
  },
  threshold: 1024, // 1KB minimum
  level: 6,
}));

app.use(express.json({ limit: '100kb' }));

// Trust proxy (behind nginx)
app.set('trust proxy', 1); // Trust only the first proxy (nginx)

// Request logger — structured JSON for every request
app.use(requestLogger);

// IP-level rate limit (1000/min per IP, all keys)
app.use('/v1/', ipRateLimit);
app.use('/auth/', ipRateLimit);

// ── Cache-Control helper ──────────────────────────────────────────────

function cacheControl(maxAge) {
  return (req, res, next) => {
    res.set('Cache-Control', `public, max-age=${maxAge}, s-maxage=${maxAge}`);
    next();
  };
}

// ── RapiDoc docs page ────────────────────────────────────────────────

const docsHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>API Documentation — SentinelCT</title>
  <meta name="description" content="Complete API reference for SentinelCT. 18+ endpoints for Twitter user profiles, tweets, search, trends, and real-time streaming with crypto contract detection.">
  <link rel="icon" type="image/svg+xml" href="/icon.svg">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { background: #0d1117; }
    .sentinel-header {
      background: linear-gradient(135deg, #0d1117, #161b22);
      border-bottom: 1px solid #30363d;
      padding: 18px 28px;
      display: flex; align-items: center; gap: 18px; flex-wrap: wrap;
    }
    .header-brand { display: flex; align-items: center; gap: 10px; }
    .header-brand .logo { font-size: 22px; font-weight: 700; color: #22d3ee; letter-spacing: -0.5px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
    .header-brand .badge { background: rgba(34,211,238,.12); color: #22d3ee; font-size: 10px; font-weight: 600; padding: 2px 8px; border-radius: 10px; border: 1px solid rgba(34,211,238,.25); letter-spacing: .5px; }
    .header-sep { width: 1px; height: 24px; background: #30363d; }
    .header-tagline { color: #8b949e; font-size: 13px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
    .header-tagline span { color: #58a6ff; }
    .header-features { display: flex; gap: 16px; margin-left: auto; flex-wrap: wrap; }
    .header-features .feat { display: flex; align-items: center; gap: 5px; color: #8b949e; font-size: 11px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
    .header-features .dot { width: 5px; height: 5px; border-radius: 50%; background: #22d3ee; }
    rapi-doc { width: 100%; height: calc(100vh - 62px); }
    @media (max-width: 768px) {
      .header-features { display: none; }
      .header-sep { display: none; }
      .sentinel-header { padding: 14px 16px; }
    }
  </style>
</head>
<body>
  <div class="sentinel-header">
    <div class="header-brand"><img src="/logo.svg" alt="SentinelCT" style="height:32px;width:auto;"><span class="badge">v1.0</span></div>
    <div class="header-sep"></div>
    <div class="header-tagline">Fast, Unlimited Twitter/X Data API &mdash; <span>Crypto Intelligence Built In</span></div>
    <div class="header-features">
      <div class="feat"><div class="dot"></div>Real-Time Monitoring</div>
      <div class="feat"><div class="dot"></div>Contract Detection</div>
      <div class="feat"><div class="dot"></div>DexScreener Enrichment</div>
      <div class="feat"><div class="dot"></div>WebSocket Streaming</div>
    </div>
  </div>
  <rapi-doc id="rapidoc" spec-url="/docs/openapi.json" theme="dark" bg-color="#0d1117" text-color="#e6edf3"
    header-color="#161b22" primary-color="#22d3ee" nav-bg-color="#161b22" nav-text-color="#c9d1d9"
    nav-hover-bg-color="#21262d" nav-hover-text-color="#22d3ee" nav-accent-color="#22d3ee"
    nav-accent-text-color="#0d1117" nav-item-spacing="compact" render-style="focused"
    show-header="false" show-info="true" info-description-headings-in-navbar="true"
    allow-try="true" allow-authentication="true" persist-auth="true" schema-style="table"
    schema-expand-level="2" default-schema-tab="schema" response-area-height="300px"
    show-method-in-nav-bar="as-colored-text" use-path-in-nav-bar="true" font-size="regular"
    mono-font="'SF Mono','Fira Code','Fira Mono',Menlo,monospace"
    regular-font="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',sans-serif"
    load-fonts="false"></rapi-doc>
  <button id="mobile-nav-btn" onclick="toggleMobileNav()" aria-label="Toggle navigation">&#9776;</button>
  <div id="mobile-nav-overlay" onclick="toggleMobileNav()"></div>
  <style>
    #mobile-nav-btn {
      display: none; position: fixed; bottom: 20px; right: 20px; z-index: 9999;
      width: 48px; height: 48px; border-radius: 50%; border: 1px solid #30363d;
      background: #161b22; color: #22d3ee; font-size: 22px; cursor: pointer;
      box-shadow: 0 4px 12px rgba(0,0,0,.5); transition: background .2s;
    }
    #mobile-nav-btn:hover { background: #21262d; }
    #mobile-nav-overlay {
      display: none; position: fixed; inset: 0; background: rgba(0,0,0,.6); z-index: 9998;
    }
    @media (max-width: 768px) { #mobile-nav-btn { display: block; } }
  </style>
  <script type="module" src="https://unpkg.com/rapidoc/dist/rapidoc-min.js"></script>
  <script>
    let navOpen = false;
    function toggleMobileNav() {
      const el = document.getElementById('rapidoc');
      const overlay = document.getElementById('mobile-nav-overlay');
      if (!el || !el.shadowRoot) return;
      const nav = el.shadowRoot.querySelector('nav.nav-bar') || el.shadowRoot.querySelector('.nav-bar');
      if (!nav) return;
      navOpen = !navOpen;
      if (navOpen) {
        nav.style.display = 'flex';
        nav.style.position = 'fixed';
        nav.style.left = '0';
        nav.style.top = '0';
        nav.style.bottom = '0';
        nav.style.width = '280px';
        nav.style.zIndex = '10000';
        nav.style.overflowY = 'auto';
        nav.style.background = '#161b22';
        overlay.style.display = 'block';
      } else {
        nav.style.display = '';
        nav.style.position = '';
        nav.style.left = '';
        nav.style.top = '';
        nav.style.bottom = '';
        nav.style.width = '';
        nav.style.zIndex = '';
        nav.style.overflowY = '';
        nav.style.background = '';
        overlay.style.display = 'none';
      }
    }
    // Close nav when a link inside is clicked
    document.getElementById('rapidoc')?.addEventListener('spec-loaded', () => {
      const el = document.getElementById('rapidoc');
      if (!el || !el.shadowRoot) return;
      el.shadowRoot.addEventListener('click', (e) => {
        if (navOpen && e.target.closest('.nav-bar-tag-and-paths, .nav-bar-info, .nav-bar-h1')) {
          setTimeout(() => toggleMobileNav(), 150);
        }
      });
    });
  </script>
</body>
</html>`;

// ── Routes ────────────────────────────────────────────────────────────

// API docs
app.get('/docs/openapi.json', (req, res) => {
  res.set('Cache-Control', 'public, max-age=60');
  res.json(swaggerSpec);
});
app.get('/docs', (req, res) => {
  res.setHeader('Content-Type', 'text/html');
  res.send(docsHtml);
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Public analytics tracking endpoint — no auth
app.use('/api/track', trackRoutes);

// Payment routes — must be before general /auth mount
app.use('/auth/payment', paymentRoutes);

// Auth routes — public
app.use('/auth', authRoutes);

// API v1 routes — API key + rate limit + credit check + input validation + abuse detection
const v1Chain = [errorLogger, apiKeyAuth, rateLimitMiddleware, creditCheck, abuseDetector, burstLimiter, validateParams];
app.use('/v1/user', ...v1Chain, cacheControl(config.CACHE_TTL.user), userRoutes);
app.use('/v1/tweet', ...v1Chain, cacheControl(config.CACHE_TTL.tweet), tweetRoutes);
app.use('/v1/search', ...v1Chain, cacheControl(config.CACHE_TTL.search), searchRoutes);
app.use('/v1/list', ...v1Chain, cacheControl(config.CACHE_TTL.timeline), listRoutes);
app.use('/v1/trends', ...v1Chain, cacheControl(300), trendRoutes);
app.use('/v1/monitor', monitorRoutes); // Admin auth handled internally

// MCP (Model Context Protocol) endpoint — wraps /v1/* as MCP tools.
// Mounted outside the v1Chain. Per-request lite auth happens here; the
// full v1 middleware chain still runs inside each tool's loopback call.
app.use('/mcp', createMcpRouter());

// OAuth 2.1 discovery (RFC 9728 + RFC 8414) and endpoints (RFC 6749/7591/7009).
// Used by Claude Desktop's "Custom Connector" UI flow.
app.get('/.well-known/oauth-protected-resource', protectedResource);
app.get('/.well-known/oauth-authorization-server', authorizationServer);
app.use('/oauth', createOAuthRouter());

// Admin routes
app.use('/admin/keys', adminAuth, adminKeyRoutes);
app.use('/admin/usage', adminAuth, adminUsageRoutes);
app.use('/admin/health', adminAuth, adminHealthRoutes);
app.use('/admin/promo', adminAuth, adminPromoRoutes);
app.use('/admin/dashboard/promos', jwtAdminAuth, adminPromoRoutes);
app.use('/admin/tickets', adminAuth, adminTicketRoutes);
app.use('/admin/dashboard/tickets', jwtAdminAuth, adminTicketRoutes);
app.use('/admin/dashboard/keys', jwtAdminAuth, adminKeyRoutes);

// Admin dashboard routes (JWT-based auth for frontend admin panel)
app.use('/admin/dashboard/packs', jwtAdminAuth, adminPackRoutes);
app.use('/admin/dashboard/articles', jwtAdminAuth, adminArticleRoutes);
app.use('/admin/dashboard/seo', jwtAdminAuth, adminSeoRoutes);
app.use('/admin/dashboard/wallets', jwtAdminAuth, adminWalletRoutes);
app.use('/admin/dashboard/telegram', jwtAdminAuth, adminTelegramRoutes);
app.use('/admin/dashboard', jwtAdminAuth, adminDashboardRoutes);

// User ticket routes (JWT auth, mounted under /auth/tickets)
app.use('/auth/tickets', ticketRoutes);

// Public SEO settings (head tags, verification codes — no auth, 10min cache)
app.get('/seo/public', cacheControl(600), async (req, res) => {
  try {
    const SiteSettings = require('./db/models/SiteSettings');
    const settings = await SiteSettings.findById('seo').lean();
    res.json({
      customHeadTags: settings?.customHeadTags || '',
      googleVerification: settings?.googleVerification || '',
      bingVerification: settings?.bingVerification || '',
    });
  } catch {
    res.json({ customHeadTags: '', googleVerification: '', bingVerification: '' });
  }
});

// Public articles (no auth, 5min cache)
app.use('/articles', cacheControl(300), articleRoutes);

// Public endpoint: active credit packs (no auth, 60s cache)
app.get('/auth/packs', cacheControl(60), async (req, res) => {
  try {
    const packs = await packService.getActivePacks();
    res.json({ status: 'success', data: packs });
  } catch (err) {
    res.status(500).json({ status: 'error', error: { message: 'Failed to load packs' } });
  }
});

// Sitemap.xml — auto-generated with article slugs
app.get('/sitemap.xml', async (req, res) => {
  try {
    // Check Redis cache
    const redis = req.app.locals.redis;
    if (redis) {
      const cached = await redis.get('twapi:sitemap_cache');
      if (cached) {
        res.set('Content-Type', 'application/xml');
        res.set('Cache-Control', 'public, max-age=3600, s-maxage=3600');
        return res.send(cached);
      }
    }

    const Article = require('./db/models/Article');
    const articles = await Article.find({ isPublished: true }).select('slug updatedAt').lean();
    const base = 'https://sentinel-ct.fun';
    const staticPages = [
      { loc: '/', priority: '1.0', changefreq: 'weekly' },
      { loc: '/docs', priority: '0.9', changefreq: 'monthly' },
      { loc: '/blog', priority: '0.8', changefreq: 'daily' },
      { loc: '/faq', priority: '0.6', changefreq: 'monthly' },
      { loc: '/terms', priority: '0.3', changefreq: 'yearly' },
      { loc: '/privacy', priority: '0.3', changefreq: 'yearly' },
      { loc: '/cookies', priority: '0.3', changefreq: 'yearly' },
    ];
    let xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';
    for (const p of staticPages) {
      xml += `  <url><loc>${base}${p.loc}</loc><changefreq>${p.changefreq}</changefreq><priority>${p.priority}</priority></url>\n`;
    }
    for (const a of articles) {
      xml += `  <url><loc>${base}/blog/${a.slug}</loc><lastmod>${new Date(a.updatedAt).toISOString().split('T')[0]}</lastmod><changefreq>weekly</changefreq><priority>0.7</priority></url>\n`;
    }
    xml += '</urlset>';

    // Cache for 1 hour
    if (redis) {
      await redis.set('twapi:sitemap_cache', xml, 'EX', 3600);
    }

    res.set('Content-Type', 'application/xml');
    res.set('Cache-Control', 'public, max-age=3600, s-maxage=3600');
    res.send(xml);
  } catch (err) {
    res.status(500).send('Error generating sitemap');
  }
});

// Robots.txt — serve from admin SEO settings or default
app.get('/robots.txt', cacheControl(86400), async (req, res) => {
  res.set('Content-Type', 'text/plain');

  try {
    const SiteSettings = require('./db/models/SiteSettings');
    const settings = await SiteSettings.findById('seo').lean();
    if (settings?.robotsTxt?.trim()) {
      return res.send(settings.robotsTxt);
    }
  } catch {
    // Fall through to default
  }

  res.send(`User-agent: *
Allow: /
Allow: /docs
Allow: /blog
Allow: /faq
Allow: /terms
Allow: /privacy
Disallow: /dashboard/
Disallow: /admin-panel/
Disallow: /v1/
Disallow: /admin/
Disallow: /auth/
Disallow: /login
Disallow: /register
Disallow: /forgot-password
Disallow: /reset-password
Disallow: /verify-email

Sitemap: https://sentinel-ct.fun/sitemap.xml
`);
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    status: 'error',
    error: { code: 'NOT_FOUND', message: `Route ${req.method} ${req.path} not found` },
  });
});

// Global error handler — NEVER expose stack traces or internal details
app.use((err, req, res, _next) => {
  log.error(`[Server] Unhandled error on ${req.method} ${req.path}`, {
    message: err.message,
    stack: err.stack,
  });
  res.status(500).json({
    status: 'error',
    error: { code: 'INTERNAL_ERROR', message: 'An internal error occurred' },
  });
});

// ── Server start ──────────────────────────────────────────────────────

async function start() {
  await connectDB();
  await packService.seedIfEmpty();

  const redis = new Redis(config.REDIS_URL, {
    maxRetriesPerRequest: 3,
    retryStrategy(times) {
      if (times > 10) return null;
      return Math.min(times * 200, 5000);
    },
  });

  redis.on('connect', () => log.info(`[Redis] Connected (worker ${process.pid})`));
  redis.on('error', (err) => log.error('[Redis] Error', { message: err.message }));

  app.locals.redis = redis;

  const server = http.createServer(app);
  const { streamService } = setupWebSocket(server, redis);

  // Initialize payment services with Redis
  priceService.init(redis);
  paymentService.init(redis);

  server.listen(config.PORT, () => {
    log.info(`[Server] Worker ${process.pid} listening on port ${config.PORT}`);

    // Start payment monitor & sweep ONLY on worker 1 (singleton services)
    if (cluster.worker.id === 1 && config.PAYMENT.SEED_PHRASE) {
      paymentMonitor.start(redis);
      sweepService.start();
      console.log('[Cluster] Worker 1 running payment monitor + sweep');
    }
  });

  // ── Graceful shutdown ────────────────────────────────────────────

  let isShuttingDown = false;

  const shutdown = async (signal) => {
    if (isShuttingDown) return;
    isShuttingDown = true;
    log.info(`[Server] Worker ${process.pid} received ${signal}, draining...`);

    // Stop accepting new connections
    server.close(() => {
      log.info(`[Server] Worker ${process.pid} closed all connections`);
    });

    // Stop background workers
    paymentMonitor.stop();
    sweepService.stop();

    // Drain existing connections (30s timeout)
    await streamService.stop();
    redis.disconnect();

    setTimeout(() => {
      log.warn(`[Server] Worker ${process.pid} forced exit after 30s timeout`);
      process.exit(1);
    }, 30000);

    // Wait for server.close callback
    setTimeout(() => process.exit(0), 2000);
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((err) => {
  log.error('[Server] Failed to start', { message: err.message, stack: err.stack });
  process.exit(1);
});

} // end cluster worker block
