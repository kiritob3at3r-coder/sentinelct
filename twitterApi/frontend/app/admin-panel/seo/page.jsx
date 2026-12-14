"use client"

import { useState, useEffect } from "react"
import { admin } from "@/lib/admin"
import { Save, RefreshCw, Globe, Eye } from "lucide-react"

export default function AdminSeoPage() {
  const [settings, setSettings] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [regenerating, setRegenerating] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    admin.seo().then(setSettings).catch(() => {}).finally(() => setLoading(false))
  }, [])

  const handleSave = async () => {
    setSaving(true)
    setSaved(false)
    try {
      const updated = await admin.updateSeo(settings)
      setSettings(updated)
      setSaved(true)
      setTimeout(() => setSaved(false), 3000)
    } catch {}
    setSaving(false)
  }

  const handleRegenSitemap = async () => {
    setRegenerating(true)
    try {
      await admin.regenerateSitemap()
    } catch {}
    setRegenerating(false)
  }

  const update = (key, value) => setSettings(prev => ({ ...prev, [key]: value }))

  if (loading) return <div className="flex justify-center py-20"><div className="w-6 h-6 border-2 border-[#f97316] border-t-transparent rounded-full animate-spin" /></div>
  if (!settings) return null

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-[#e6edf3]">SEO Settings</h1>
        <button onClick={handleSave} disabled={saving}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#f97316] text-white text-sm font-semibold hover:bg-[#ea580c] transition-colors disabled:opacity-50">
          <Save className="w-4 h-4" />
          {saving ? "Saving..." : saved ? "Saved!" : "Save Changes"}
        </button>
      </div>

      {/* Meta defaults */}
      <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-5 space-y-4">
        <h2 className="text-sm font-semibold text-[#e6edf3]">Default Meta Tags</h2>
        <div>
          <label className="text-xs text-[#8b949e] mb-1.5 block">Default Title</label>
          <input value={settings.defaultTitle || ""} onChange={e => update("defaultTitle", e.target.value)}
            className="w-full px-4 py-2.5 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm focus:outline-none focus:border-[#f97316]"
            placeholder="SentinelCT — Real-Time Twitter/X Data API" />
        </div>
        <div>
          <label className="text-xs text-[#8b949e] mb-1.5 block">Default Description</label>
          <textarea value={settings.defaultDescription || ""} onChange={e => update("defaultDescription", e.target.value)} rows={3}
            className="w-full px-4 py-2.5 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm focus:outline-none focus:border-[#f97316] resize-none"
            placeholder="Fast, real-time Twitter/X data API with crypto intelligence..." />
        </div>
        <div>
          <label className="text-xs text-[#8b949e] mb-1.5 block">Keywords</label>
          <input value={settings.defaultKeywords || ""} onChange={e => update("defaultKeywords", e.target.value)}
            className="w-full px-4 py-2.5 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm focus:outline-none focus:border-[#f97316]"
            placeholder="twitter api, crypto intelligence, real-time data, contract detection" />
          <p className="text-[11px] text-[#8b949e] mt-1">Comma-separated keywords for the meta keywords tag</p>
        </div>
        <div>
          <label className="text-xs text-[#8b949e] mb-1.5 block">Default OG Image URL</label>
          <input value={settings.defaultOgImage || ""} onChange={e => update("defaultOgImage", e.target.value)}
            className="w-full px-4 py-2.5 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm focus:outline-none focus:border-[#f97316]"
            placeholder="https://sentinel-ct.fun/og-default.png" />
        </div>
      </div>

      {/* Verification Codes */}
      <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-5 space-y-4">
        <h2 className="text-sm font-semibold text-[#e6edf3]">Search Console Verification</h2>
        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <label className="text-xs text-[#8b949e] mb-1.5 block">Google Verification Code</label>
            <input value={settings.googleVerification || ""} onChange={e => update("googleVerification", e.target.value)}
              className="w-full px-4 py-2.5 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm focus:outline-none focus:border-[#f97316]"
              placeholder="Google Search Console verification" />
          </div>
          <div>
            <label className="text-xs text-[#8b949e] mb-1.5 block">Bing Verification Code</label>
            <input value={settings.bingVerification || ""} onChange={e => update("bingVerification", e.target.value)}
              className="w-full px-4 py-2.5 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm focus:outline-none focus:border-[#f97316]"
              placeholder="Bing Webmaster verification" />
          </div>
        </div>
      </div>

      {/* Custom Head Tags */}
      <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-5 space-y-4">
        <h2 className="text-sm font-semibold text-[#e6edf3]">Custom &lt;head&gt; Tags</h2>
        <p className="text-xs text-[#8b949e]">Raw HTML injected into the &lt;head&gt; section. Use for analytics scripts, custom meta tags, etc.</p>
        <textarea value={settings.customHeadTags || ""} onChange={e => update("customHeadTags", e.target.value)} rows={5}
          className="w-full px-4 py-2.5 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm font-mono focus:outline-none focus:border-[#f97316] resize-none"
          placeholder='<script async src="https://www.googletagmanager.com/gtag/js?id=G-XXXXX"></script>' />
      </div>

      {/* Robots.txt */}
      <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-5 space-y-4">
        <h2 className="text-sm font-semibold text-[#e6edf3]">robots.txt</h2>
        <p className="text-xs text-[#8b949e]">Leave empty to use the default robots.txt. Custom content will override it.</p>
        <textarea value={settings.robotsTxt || ""} onChange={e => update("robotsTxt", e.target.value)} rows={10}
          className="w-full px-4 py-2.5 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm font-mono focus:outline-none focus:border-[#f97316] resize-none"
          placeholder={`User-agent: *\nAllow: /\nDisallow: /dashboard/\nDisallow: /admin-panel/\n\nSitemap: https://sentinel-ct.fun/sitemap.xml`} />
      </div>

      {/* Sitemap */}
      <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#e6edf3]">Sitemap</h2>
          <button onClick={handleRegenSitemap} disabled={regenerating}
            className="flex items-center gap-2 px-3 py-1.5 text-xs rounded-lg border border-[#30363d] text-[#8b949e] hover:text-[#e6edf3] transition-colors disabled:opacity-50">
            <RefreshCw className={`w-3.5 h-3.5 ${regenerating ? "animate-spin" : ""}`} />
            {regenerating ? "Regenerating..." : "Regenerate Sitemap"}
          </button>
        </div>
        <p className="text-xs text-[#8b949e]">
          Sitemap is auto-generated from static pages and published articles.
          <a href="/sitemap.xml" target="_blank" className="text-[#f97316] ml-1 hover:underline">View sitemap.xml</a>
        </p>
      </div>

      {/* Preview Section */}
      <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-5 space-y-6">
        <div className="flex items-center gap-2">
          <Eye className="w-4 h-4 text-[#f97316]" />
          <h2 className="text-sm font-semibold text-[#e6edf3]">Social Preview</h2>
        </div>

        {/* Twitter Card Preview */}
        <div>
          <p className="text-xs text-[#8b949e] mb-2">Twitter / X Card</p>
          <div className="max-w-md rounded-xl border border-[#30363d] overflow-hidden">
            {(settings.defaultOgImage) && (
              <img src={settings.defaultOgImage} alt="OG Preview" className="w-full h-auto bg-[#0d1117]"
                onError={(e) => { e.target.style.display = 'none' }} />
            )}
            <div className="p-3 bg-[#0d1117]">
              <p className="text-xs text-[#8b949e]">sentinel-ct.fun</p>
              <p className="text-sm font-medium text-[#e6edf3] truncate">{settings.defaultTitle || "SentinelCT"}</p>
              <p className="text-xs text-[#8b949e] line-clamp-2 mt-0.5">{settings.defaultDescription || ""}</p>
            </div>
          </div>
        </div>

        {/* Google Search Preview */}
        <div>
          <p className="text-xs text-[#8b949e] mb-2">Google Search Result</p>
          <div className="max-w-lg">
            <p className="text-xs text-[#8b949e]">https://sentinel-ct.fun</p>
            <p className="text-base text-[#58a6ff] hover:underline cursor-pointer">{settings.defaultTitle || "SentinelCT"}</p>
            <p className="text-xs text-[#8b949e] mt-0.5 line-clamp-2">{settings.defaultDescription || ""}</p>
          </div>
        </div>
      </div>
    </div>
  )
}
