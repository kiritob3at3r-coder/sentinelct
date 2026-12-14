"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { ArrowLeft, Clock, Loader2 } from "lucide-react"
import { SentinelCTLogo } from "@/components/sentinel-logo"

const CATEGORIES = ["all", "crypto", "markets", "twitter", "ai", "analysis"]

function readingTime(html) {
  const text = html?.replace(/<[^>]+>/g, "") || ""
  return Math.max(1, Math.ceil(text.split(/\s+/).length / 200))
}

export default function BlogPage() {
  const [articles, setArticles] = useState([])
  const [loading, setLoading] = useState(true)
  const [category, setCategory] = useState("all")

  useEffect(() => {
    const qs = category !== "all" ? `?category=${category}` : ""
    fetch(`/articles${qs}`)
      .then(r => r.json())
      .then(body => {
        if (body.status === "success") setArticles(body.data || [])
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [category])

  return (
    <div className="min-h-screen bg-[#0d1117]">
      {/* Header */}
      <div className="border-b border-[#30363d] bg-[#0d1117]">
        <div className="max-w-5xl mx-auto px-4 py-6 flex items-center gap-4">
          <Link href="/" className="flex items-center gap-1.5 text-sm text-[#8b949e] hover:text-[#e6edf3] transition-colors">
            <ArrowLeft className="w-4 h-4" />Back
          </Link>
          <div className="h-4 w-px bg-[#30363d]" />
          <Link href="/"><SentinelCTLogo className="h-7" /></Link>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 py-12">
        <h1 className="text-3xl font-bold text-white mb-2">Blog</h1>
        <p className="text-[#8b949e] mb-8">Research, analysis, and insights from SentinelCT.</p>

        {/* Category filter */}
        <div className="flex flex-wrap gap-2 mb-8">
          {CATEGORIES.map(c => (
            <button
              key={c}
              onClick={() => { setCategory(c); setLoading(true) }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                category === c
                  ? "bg-[#22d3ee]/10 text-[#22d3ee] border border-[#22d3ee]/30"
                  : "border border-[#30363d] text-[#8b949e] hover:text-[#e6edf3] hover:border-[#30363d]"
              }`}
            >
              {c.charAt(0).toUpperCase() + c.slice(1)}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="w-6 h-6 text-[#22d3ee] animate-spin" />
          </div>
        ) : articles.length === 0 ? (
          <div className="text-center py-20 text-[#8b949e]">No articles found.</div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {articles.map(a => (
              <Link key={a.slug} href={`/blog/${a.slug}`} className="group rounded-xl border border-[#30363d] bg-[#161b22] overflow-hidden hover:border-[#22d3ee]/30 transition-all hover:shadow-lg hover:shadow-[#22d3ee]/5">
                {a.coverImage && (
                  <div className="h-48 overflow-hidden">
                    <img src={a.coverImage} alt={a.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                  </div>
                )}
                <div className="p-5">
                  <div className="flex items-center gap-3 mb-3">
                    <span className="text-[10px] font-semibold text-[#22d3ee] uppercase tracking-wider">{a.category}</span>
                    <span className="text-[10px] text-[#8b949e]">{new Date(a.publishedAt || a.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>
                  </div>
                  <h2 className="text-lg font-semibold text-[#e6edf3] group-hover:text-[#22d3ee] transition-colors mb-2 line-clamp-2">{a.title}</h2>
                  <p className="text-sm text-[#8b949e] line-clamp-3">{a.excerpt}</p>
                  <div className="flex items-center gap-4 mt-4 text-xs text-[#8b949e]">
                    <span>{a.author}</span>
                    <div className="flex items-center gap-1"><Clock className="w-3 h-3" />{readingTime(a.content || a.excerpt)} min read</div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Footer */}
      <footer className="border-t border-[#30363d]/50 bg-[#0d1117] mt-12">
        <div className="max-w-5xl mx-auto px-4 py-8 flex flex-wrap gap-6 text-xs text-[#8b949e]">
          <Link href="/terms" className="hover:text-[#e6edf3]">Terms of Service</Link>
          <Link href="/privacy" className="hover:text-[#e6edf3]">Privacy Policy</Link>
          <Link href="/cookies" className="hover:text-[#e6edf3]">Cookie Policy</Link>
        </div>
      </footer>
    </div>
  )
}
