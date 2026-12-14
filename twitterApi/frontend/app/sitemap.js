const BASE_URL = 'https://sentinel-ct.fun';

export const dynamic = 'force-dynamic';

export default async function sitemap() {
  const today = new Date().toISOString();

  const staticPages = [
    { url: `${BASE_URL}/`, lastModified: today, changeFrequency: 'weekly', priority: 1.0 },
    { url: `${BASE_URL}/docs`, lastModified: today, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${BASE_URL}/blog`, lastModified: today, changeFrequency: 'daily', priority: 0.8 },
    { url: `${BASE_URL}/faq`, lastModified: today, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${BASE_URL}/terms`, lastModified: '2026-04-01', changeFrequency: 'yearly', priority: 0.3 },
    { url: `${BASE_URL}/privacy`, lastModified: '2026-04-01', changeFrequency: 'yearly', priority: 0.3 },
    { url: `${BASE_URL}/cookies`, lastModified: '2026-04-01', changeFrequency: 'yearly', priority: 0.3 },
  ];

  let articlePages = [];
  try {
    const res = await fetch('http://localhost:3200/articles/?limit=200', {
      cache: 'no-store',
    });
    if (res.ok) {
      const json = await res.json();
      const articles = json.data || [];
      articlePages = articles.map((a) => ({
        url: `${BASE_URL}/blog/${a.slug}`,
        lastModified: a.updatedAt || a.publishedAt || a.createdAt,
        changeFrequency: 'weekly',
        priority: 0.7,
      }));
    }
  } catch {
    // If API is down, return static pages only
  }

  return [...staticPages, ...articlePages];
}
