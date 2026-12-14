"use client"

import { useState, useEffect, useRef, useMemo } from "react"
import { admin } from "@/lib/admin"
import { Plus, Pencil, Trash2, X, Eye, Save, Loader2 } from "lucide-react"
import dynamic from "next/dynamic"

const ReactQuill = dynamic(() => import("react-quill-new"), { ssr: false })
import "react-quill-new/dist/quill.snow.css"

const CATEGORIES = ["crypto", "markets", "twitter", "ai", "analysis"]

function slugify(str) {
  return str.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 100)
}

const quillModules = {
  toolbar: [
    [{ header: [1, 2, 3, false] }],
    ["bold", "italic", "underline", "strike"],
    [{ list: "ordered" }, { list: "bullet" }],
    ["blockquote", "code-block"],
    ["link", "image"],
    ["clean"],
  ],
}

export default function AdminArticles() {
  const [articles, setArticles] = useState([])
  const [loading, setLoading] = useState(true)
  const [mode, setMode] = useState("list") // list | create | edit
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    title: "", slug: "", excerpt: "", content: "", coverImage: "",
    category: "crypto", tags: "", author: "SentinelCT Research",
    metaTitle: "", metaDescription: "", ogImage: "", isPublished: false,
  })
  const [editSlug, setEditSlug] = useState(null)
  const [preview, setPreview] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState(null)

  const load = () => admin.articles().then(setArticles).catch(() => {}).finally(() => setLoading(false))
  useEffect(() => { load() }, [])

  const resetForm = () => setForm({
    title: "", slug: "", excerpt: "", content: "", coverImage: "",
    category: "crypto", tags: "", author: "SentinelCT Research",
    metaTitle: "", metaDescription: "", ogImage: "", isPublished: false,
  })

  const startCreate = () => {
    resetForm()
    setEditSlug(null)
    setMode("create")
    setPreview(false)
  }

  const startEdit = async (slug) => {
    try {
      const a = await admin.articleDetail(slug)
      setForm({
        title: a.title, slug: a.slug, excerpt: a.excerpt, content: a.content,
        coverImage: a.coverImage || "", category: a.category || "crypto",
        tags: (a.tags || []).join(", "), author: a.author || "SentinelCT Research",
        metaTitle: a.metaTitle || "", metaDescription: a.metaDescription || "",
        ogImage: a.ogImage || "", isPublished: a.isPublished || false,
      })
      setEditSlug(slug)
      setMode("edit")
      setPreview(false)
    } catch {}
  }

  const save = async (publish) => {
    setSaving(true)
    try {
      const data = {
        title: form.title,
        slug: form.slug || slugify(form.title),
        excerpt: form.excerpt,
        content: form.content,
        coverImage: form.coverImage,
        category: form.category,
        tags: form.tags.split(",").map(t => t.trim()).filter(Boolean),
        author: form.author,
        metaTitle: form.metaTitle,
        metaDescription: form.metaDescription,
        ogImage: form.ogImage,
        isPublished: publish !== undefined ? publish : form.isPublished,
      }

      if (mode === "create") {
        await admin.createArticle(data)
      } else {
        await admin.updateArticle(editSlug, data)
      }

      setMode("list")
      resetForm()
      load()
    } catch {}
    setSaving(false)
  }

  const deleteArticle = async (slug) => {
    await admin.deleteArticle(slug)
    setDeleteConfirm(null)
    load()
  }

  if (loading) return <div className="flex justify-center py-20"><div className="w-6 h-6 border-2 border-[#f97316] border-t-transparent rounded-full animate-spin" /></div>

  // ── Editor view ──
  if (mode === "create" || mode === "edit") {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-[#e6edf3]">{mode === "create" ? "New Article" : "Edit Article"}</h1>
          <div className="flex items-center gap-2">
            <button onClick={() => setPreview(!preview)} className="flex items-center gap-2 px-3 py-2 rounded-lg border border-[#30363d] text-sm text-[#8b949e] hover:text-[#e6edf3]">
              <Eye className="w-4 h-4" />{preview ? "Editor" : "Preview"}
            </button>
            <button onClick={() => { setMode("list"); resetForm() }} className="flex items-center gap-2 px-3 py-2 rounded-lg border border-[#30363d] text-sm text-[#8b949e] hover:text-[#e6edf3]">
              <X className="w-4 h-4" />Cancel
            </button>
          </div>
        </div>

        {preview ? (
          <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-6">
            {form.coverImage && <img src={form.coverImage} alt="" className="w-full h-64 object-cover rounded-lg mb-6" />}
            <span className="text-xs font-semibold text-[#22d3ee] uppercase">{form.category}</span>
            <h1 className="text-3xl font-bold text-white mt-2 mb-3">{form.title || "Untitled"}</h1>
            <p className="text-[#8b949e] mb-6">{form.excerpt}</p>
            <div className="prose prose-invert max-w-none article-content" dangerouslySetInnerHTML={{ __html: form.content }} />
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-[#8b949e] mb-1 block">Title</label>
                <input type="text" value={form.title} onChange={e => setForm({ ...form, title: e.target.value, slug: form.slug || slugify(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm" placeholder="Article title" />
              </div>
              <div>
                <label className="text-xs text-[#8b949e] mb-1 block">Slug</label>
                <input type="text" value={form.slug} onChange={e => setForm({ ...form, slug: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm" placeholder="url-friendly-slug" />
              </div>
            </div>

            <div>
              <label className="text-xs text-[#8b949e] mb-1 block">Excerpt (for cards & meta description)</label>
              <textarea rows={2} value={form.excerpt} onChange={e => setForm({ ...form, excerpt: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm resize-none" placeholder="Brief summary (160 chars)" maxLength={300} />
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className="text-xs text-[#8b949e] mb-1 block">Category</label>
                <select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm">
                  {CATEGORIES.map(c => <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-[#8b949e] mb-1 block">Tags (comma separated)</label>
                <input type="text" value={form.tags} onChange={e => setForm({ ...form, tags: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm" placeholder="crypto, trading" />
              </div>
              <div>
                <label className="text-xs text-[#8b949e] mb-1 block">Author</label>
                <input type="text" value={form.author} onChange={e => setForm({ ...form, author: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm" />
              </div>
            </div>

            <div>
              <label className="text-xs text-[#8b949e] mb-1 block">Cover Image URL</label>
              <input type="text" value={form.coverImage} onChange={e => setForm({ ...form, coverImage: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm" placeholder="https://images.unsplash.com/..." />
            </div>

            <div>
              <label className="text-xs text-[#8b949e] mb-1 block">Content</label>
              <div className="rounded-lg border border-[#30363d] overflow-hidden bg-white [&_.ql-toolbar]:bg-[#161b22] [&_.ql-toolbar]:border-[#30363d] [&_.ql-container]:border-[#30363d] [&_.ql-editor]:min-h-[400px] [&_.ql-editor]:text-[#1a1a1a]">
                <ReactQuill theme="snow" value={form.content} onChange={val => setForm({ ...form, content: val })} modules={quillModules} />
              </div>
            </div>

            <details className="rounded-xl border border-[#30363d] bg-[#161b22] p-4">
              <summary className="text-xs font-semibold text-[#8b949e] cursor-pointer">SEO Fields (optional)</summary>
              <div className="grid sm:grid-cols-2 gap-3 mt-3">
                <div>
                  <label className="text-xs text-[#8b949e] mb-1 block">Meta Title</label>
                  <input type="text" value={form.metaTitle} onChange={e => setForm({ ...form, metaTitle: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm" />
                </div>
                <div>
                  <label className="text-xs text-[#8b949e] mb-1 block">OG Image URL</label>
                  <input type="text" value={form.ogImage} onChange={e => setForm({ ...form, ogImage: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm" />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs text-[#8b949e] mb-1 block">Meta Description</label>
                  <textarea rows={2} value={form.metaDescription} onChange={e => setForm({ ...form, metaDescription: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm resize-none" />
                </div>
              </div>
            </details>

            <div className="flex items-center gap-3">
              <button onClick={() => save(false)} disabled={saving} className="flex items-center gap-2 px-4 py-2 rounded-lg border border-[#30363d] text-sm text-[#e6edf3] hover:bg-[#21262d] disabled:opacity-50">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save Draft
              </button>
              <button onClick={() => save(true)} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-[#f97316] text-white rounded-lg text-sm font-medium hover:bg-[#ea580c] disabled:opacity-50">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                Publish
              </button>
            </div>
          </div>
        )}
      </div>
    )
  }

  // ── List view ──
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-[#e6edf3]">Articles</h1>
        <button onClick={startCreate} className="flex items-center gap-2 px-4 py-2 bg-[#f97316] text-white rounded-lg text-sm font-medium hover:bg-[#ea580c]">
          <Plus className="w-4 h-4" />New Article
        </button>
      </div>

      <div className="rounded-xl border border-[#30363d] overflow-hidden">
        <table className="w-full text-sm">
          <thead><tr className="border-b border-[#30363d] bg-[#161b22]">
            <th className="text-left px-4 py-3 text-[#8b949e] font-medium">Title</th>
            <th className="text-left px-4 py-3 text-[#8b949e] font-medium hidden sm:table-cell">Category</th>
            <th className="text-center px-4 py-3 text-[#8b949e] font-medium">Status</th>
            <th className="text-left px-4 py-3 text-[#8b949e] font-medium hidden sm:table-cell">Date</th>
            <th className="px-4 py-3"></th>
          </tr></thead>
          <tbody>{articles.map(a => (
            <tr key={a.slug} className="border-b border-[#30363d]/50 hover:bg-[#161b22]/50">
              <td className="px-4 py-3 text-[#e6edf3] max-w-[250px] truncate">{a.title}</td>
              <td className="px-4 py-3 text-[#8b949e] hidden sm:table-cell capitalize">{a.category}</td>
              <td className="px-4 py-3 text-center">
                {a.isPublished
                  ? <span className="text-green-400 text-xs font-medium">Published</span>
                  : <span className="text-[#d29922] text-xs font-medium">Draft</span>}
              </td>
              <td className="px-4 py-3 text-xs text-[#8b949e] hidden sm:table-cell">{a.publishedAt ? new Date(a.publishedAt).toLocaleDateString() : "-"}</td>
              <td className="px-4 py-3 text-right">
                <div className="flex items-center justify-end gap-2">
                  <button onClick={() => startEdit(a.slug)} className="text-[#8b949e] hover:text-[#22d3ee]"><Pencil className="w-3.5 h-3.5" /></button>
                  <button onClick={() => setDeleteConfirm(a.slug)} className="text-[#8b949e] hover:text-red-400"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              </td>
            </tr>
          ))}</tbody>
        </table>
        {articles.length === 0 && <div className="px-4 py-8 text-center text-sm text-[#8b949e]">No articles yet.</div>}
      </div>

      {deleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div className="w-full max-w-sm mx-4 rounded-xl border border-[#30363d] bg-[#161b22] p-6">
            <h3 className="text-lg font-semibold text-white mb-2">Delete Article?</h3>
            <p className="text-sm text-[#8b949e] mb-6">This cannot be undone.</p>
            <div className="flex gap-3 justify-end">
              <button onClick={() => setDeleteConfirm(null)} className="px-4 py-2 rounded-lg border border-[#30363d] text-[#8b949e] text-sm hover:bg-[#21262d]">Cancel</button>
              <button onClick={() => deleteArticle(deleteConfirm)} className="px-4 py-2 rounded-lg bg-red-500 text-white text-sm hover:bg-red-600">Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
