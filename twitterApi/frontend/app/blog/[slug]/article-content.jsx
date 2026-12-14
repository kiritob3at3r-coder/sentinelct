"use client"

import { useState, useEffect } from "react"
import { useParams } from "next/navigation"
import Link from "next/link"
import { ArrowLeft, Clock, Copy, Check, Loader2 } from "lucide-react"
import { SentinelCTLogo } from "@/components/sentinel-logo"

function readingTime(html) {
  const text = html?.replace(/<[^>]+>/g, "") || ""
  return Math.max(1, Math.ceil(text.split(/\s+/).length / 200))
}

function ShareButtons({ title, slug }) {
  const [copied, setCopied] = useState(false)
  const url = typeof window !== "undefined" ? `${window.location.origin}/blog/${slug}` : ""

  const copyLink = () => {
    navigator.clipboard.writeText(url)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="flex items-center gap-3">
      <span className="text-xs text-[#8b949e]">Share:</span>
      <a
        href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="px-3 py-1.5 rounded-lg border border-[#30363d] text-xs text-[#8b949e] hover:text-[#e6edf3] hover:border-[#22d3ee]/30 transition-colors"
      >
        Twitter/X
      </a>
      <a
        href={`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="px-3 py-1.5 rounded-lg border border-[#30363d] text-xs text-[#8b949e] hover:text-[#e6edf3] hover:border-[#22d3ee]/30 transition-colors"
      >
        Telegram
      </a>
      <button
        onClick={copyLink}
        className="px-3 py-1.5 rounded-lg border border-[#30363d] text-xs text-[#8b949e] hover:text-[#e6edf3] hover:border-[#22d3ee]/30 transition-colors flex items-center gap-1"
      >
        {copied ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
        {copied ? "Copied" : "Copy Link"}
      </button>
    </div>
  )
}

export default function ArticleContent() {
  const { slug } = useParams()
  const [article, setArticle] = useState(null)
  const [related, setRelated] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!slug) return
    fetch(`/articles/${slug}`)
      .then(r => r.json())
      .then(body => {
        if (body.status === "success") {
          setArticle(body.data)
          fetch(`/articles?category=${body.data.category}&limit=3`)
            .then(r => r.json())
            .then(b => {
              if (b.status === "success") {
                setRelated((b.data || []).filter(a => a.slug !== slug).slice(0, 3))
              }
            })
            .catch(() => {})
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [slug])

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0d1117] flex items-center justify-center">
        <Loader2 className="w-6 h-6 text-[#22d3ee] animate-spin" />
      </div>
    )
  }

  if (!article) {
    return (
      <div className="min-h-screen bg-[#0d1117] flex flex-col items-center justify-center gap-4">
        <p className="text-lg text-[#8b949e]">Article not found</p>
        <Link href="/blog" className="text-[#22d3ee] hover:underline text-sm">Back to Blog</Link>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#0d1117]">
      {/* Header */}
      <div className="border-b border-[#30363d] bg-[#0d1117]">
        <div className="max-w-4xl mx-auto px-4 py-6 flex items-center gap-4">
          <Link href="/blog" className="flex items-center gap-1.5 text-sm text-[#8b949e] hover:text-[#e6edf3] transition-colors">
            <ArrowLeft className="w-4 h-4" />Blog
          </Link>
          <div className="h-4 w-px bg-[#30363d]" />
          <Link href="/"><SentinelCTLogo className="h-7" /></Link>
        </div>
      </div>

      {/* Cover Image */}
      {article.coverImage && (
        <div className="w-full max-h-[420px] overflow-hidden">
          <img src={article.coverImage} alt={article.title} className="w-full h-full object-cover" />
        </div>
      )}

      {/* Article Content */}
      <article className="max-w-[720px] mx-auto px-4 py-12">
        <div className="flex items-center gap-3 mb-4">
          <span className="text-xs font-semibold text-[#22d3ee] uppercase tracking-wider">{article.category}</span>
          <span className="text-xs text-[#8b949e]">{new Date(article.publishedAt || article.createdAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</span>
          <div className="flex items-center gap-1 text-xs text-[#8b949e]">
            <Clock className="w-3 h-3" />{readingTime(article.content)} min read
          </div>
        </div>

        <h1 className="text-3xl sm:text-4xl font-bold text-white leading-tight mb-4">{article.title}</h1>
        <p className="text-lg text-[#8b949e] mb-2">{article.author}</p>

        {article.tags?.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-8">
            {article.tags.map(t => (
              <span key={t} className="px-2 py-0.5 rounded-full border border-[#30363d] text-[10px] text-[#8b949e]">{t}</span>
            ))}
          </div>
        )}

        <div
          className="prose prose-invert max-w-none article-content text-[#c9d1d9] leading-relaxed [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:text-white [&_h2]:mt-10 [&_h2]:mb-4 [&_h3]:text-xl [&_h3]:font-semibold [&_h3]:text-white [&_h3]:mt-8 [&_h3]:mb-3 [&_p]:mb-5 [&_p]:leading-[1.8] [&_a]:text-[#22d3ee] [&_a]:underline [&_img]:rounded-lg [&_img]:my-6 [&_blockquote]:border-l-4 [&_blockquote]:border-[#22d3ee] [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:text-[#8b949e] [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:mb-2 [&_code]:bg-[#161b22] [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded [&_code]:text-[#22d3ee] [&_code]:text-sm [&_pre]:bg-[#161b22] [&_pre]:p-4 [&_pre]:rounded-lg [&_pre]:overflow-x-auto [&_strong]:text-white"
          dangerouslySetInnerHTML={{ __html: article.content }}
        />

        {/* Share */}
        <div className="border-t border-[#30363d] mt-12 pt-6 flex flex-wrap items-center justify-between gap-4">
          <ShareButtons title={article.title} slug={slug} />
          <div className="flex items-center gap-3">
            <a href="https://x.com/sentinel_ct" target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#30363d] text-xs text-[#8b949e] hover:text-[#e6edf3] hover:border-[#22d3ee]/30 transition-colors">
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
              Follow @sentinel_ct
            </a>
            <a href="https://t.me/sentinelct" target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#30363d] text-xs text-[#8b949e] hover:text-[#e6edf3] hover:border-[#22d3ee]/30 transition-colors">
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor"><path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.479.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg>
              Join Community
            </a>
          </div>
        </div>

        {/* CTA Banner */}
        <div className="mt-12 rounded-xl border border-[#22d3ee]/30 bg-[#22d3ee]/5 p-6 text-center">
          <h3 className="text-lg font-bold text-white mb-2">Monitor Crypto Twitter in Real-Time</h3>
          <p className="text-sm text-[#8b949e] mb-4">Get contract detection, DexScreener enrichment, and sub-second tweet alerts.</p>
          <Link href="/register" className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#22d3ee] text-[#0d1117] font-semibold rounded-lg hover:bg-[#06b6d4] transition-colors text-sm">
            Get Started Free
          </Link>
        </div>
      </article>

      {/* Related Articles */}
      {related.length > 0 && (
        <section className="max-w-5xl mx-auto px-4 pb-16">
          <h2 className="text-xl font-bold text-white mb-6">Related Articles</h2>
          <div className="grid md:grid-cols-3 gap-6">
            {related.map(a => (
              <Link key={a.slug} href={`/blog/${a.slug}`} className="group rounded-xl border border-[#30363d] bg-[#161b22] overflow-hidden hover:border-[#22d3ee]/30 transition-all">
                {a.coverImage && (
                  <div className="h-36 overflow-hidden">
                    <img src={a.coverImage} alt={a.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                  </div>
                )}
                <div className="p-4">
                  <span className="text-[10px] font-semibold text-[#22d3ee] uppercase">{a.category}</span>
                  <h3 className="text-sm font-semibold text-[#e6edf3] group-hover:text-[#22d3ee] mt-1 line-clamp-2">{a.title}</h3>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* JSON-LD Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Article",
            headline: article.title,
            image: article.ogImage || article.coverImage,
            author: { "@type": "Organization", name: "SentinelCT" },
            publisher: { "@type": "Organization", name: "SentinelCT" },
            datePublished: article.publishedAt,
            dateModified: article.updatedAt,
            description: article.excerpt,
          }),
        }}
      />

      <footer className="border-t border-[#30363d]/50 bg-[#0d1117]">
        <div className="max-w-5xl mx-auto px-4 py-8 flex flex-wrap gap-6 text-xs text-[#8b949e]">
          <Link href="/terms" className="hover:text-[#e6edf3]">Terms of Service</Link>
          <Link href="/privacy" className="hover:text-[#e6edf3]">Privacy Policy</Link>
          <Link href="/cookies" className="hover:text-[#e6edf3]">Cookie Policy</Link>
        </div>
      </footer>
    </div>
  )
}
