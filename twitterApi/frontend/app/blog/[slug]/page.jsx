import ArticleContent from "./article-content"

const API_BASE = "http://localhost:3200"

async function getArticle(slug) {
  try {
    const res = await fetch(`${API_BASE}/articles/${slug}`, {
      next: { revalidate: 60 },
    })
    if (!res.ok) return null
    const body = await res.json()
    return body.status === "success" ? body.data : null
  } catch {
    return null
  }
}

export async function generateMetadata({ params }) {
  const { slug } = await params
  const article = await getArticle(slug)

  if (!article) {
    return { title: "Article Not Found - SentinelCT" }
  }

  const title = article.metaTitle || article.title
  const description = article.metaDescription || article.excerpt
  const ogImage = article.ogImage || article.coverImage || "https://sentinel-ct.fun/og-default.png"
  const fullOgImage = ogImage.startsWith("http") ? ogImage : `https://sentinel-ct.fun${ogImage}`
  const url = `https://sentinel-ct.fun/blog/${slug}`

  return {
    title: `${title} - SentinelCT`,
    description,
    openGraph: {
      title,
      description,
      url,
      type: "article",
      images: [{ url: fullOgImage, width: 1200, height: 630 }],
      publishedTime: article.publishedAt,
      modifiedTime: article.updatedAt,
      authors: [article.author || "SentinelCT"],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [fullOgImage],
    },
    alternates: {
      canonical: url,
    },
  }
}

export default async function ArticlePage({ params }) {
  const { slug } = await params
  const article = await getArticle(slug)

  const jsonLd = article ? {
    "@context": "https://schema.org",
    "@type": "Article",
    "headline": article.metaTitle || article.title,
    "description": article.metaDescription || article.excerpt,
    "image": article.ogImage || article.coverImage || "https://sentinel-ct.fun/og-default.png",
    "datePublished": article.publishedAt,
    "dateModified": article.updatedAt || article.publishedAt,
    "author": {
      "@type": "Person",
      "name": article.author || "SentinelCT",
    },
    "publisher": {
      "@type": "Organization",
      "name": "SentinelCT",
      "url": "https://sentinel-ct.fun",
    },
    "mainEntityOfPage": `https://sentinel-ct.fun/blog/${slug}`,
  } : null

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}
      <ArticleContent />
    </>
  )
}
