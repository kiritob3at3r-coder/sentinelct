export default function robots() {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/docs', '/blog', '/faq', '/terms', '/privacy', '/cookies'],
        disallow: [
          '/dashboard/',
          '/admin-panel/',
          '/v1/',
          '/admin/',
          '/auth/',
          '/login',
          '/register',
          '/forgot-password',
          '/reset-password',
          '/verify-email',
        ],
      },
    ],
    sitemap: 'https://sentinel-ct.fun/sitemap-gsc.xml',
  };
}
