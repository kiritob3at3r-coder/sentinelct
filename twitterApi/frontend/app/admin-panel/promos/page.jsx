"use client"

import { useState, useEffect } from "react"
import { admin } from "@/lib/admin"
import { Plus, Trash2, X } from "lucide-react"

const PACK_OPTIONS = [
  "$4.99", "$24.99", "$49.99", "$99.99", "$249.99", "$499.99", "$1249.99", "$2499.99",
]

export default function AdminPromos() {
  const [promos, setPromos] = useState([])
  const [loading, setLoading] = useState(true)
  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm] = useState({ discountPercent: 10, maxUses: 1, expiresAt: "", applicablePacks: [] })
  const [creating, setCreating] = useState(false)
  const [detail, setDetail] = useState(null)

  const load = () => admin.promos().then(setPromos).catch(() => {}).finally(() => setLoading(false))
  useEffect(() => { load() }, [])

  const create = async () => {
    setCreating(true)
    try {
      await admin.createPromo(form)
      setShowCreate(false)
      setForm({ discountPercent: 10, maxUses: 1, expiresAt: "", applicablePacks: [] })
      load()
    } catch {}
    setCreating(false)
  }

  const deactivate = async (code) => {
    await admin.deletePromo(code)
    load()
    if (detail?.code === code) setDetail(null)
  }

  const viewDetail = async (code) => {
    const d = await admin.promoDetail(code)
    setDetail(d)
  }

  if (loading) return <div className="flex justify-center py-20"><div className="w-6 h-6 border-2 border-[#f97316] border-t-transparent rounded-full animate-spin" /></div>

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-[#e6edf3]">Promo Codes</h1>
        <button onClick={() => setShowCreate(true)} className="flex items-center gap-2 px-4 py-2 bg-[#f97316] text-white rounded-lg text-sm font-medium hover:bg-[#ea580c]">
          <Plus className="w-4 h-4" />Create Code
        </button>
      </div>

      {showCreate && (
        <div className="rounded-xl border border-[#f97316]/30 bg-[#161b22] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#e6edf3]">New Promo Code</h3>
            <button onClick={() => setShowCreate(false)}><X className="w-4 h-4 text-[#8b949e]" /></button>
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs text-[#8b949e] mb-1 block">Discount %</label>
              <input type="number" min="1" max="100" value={form.discountPercent} onChange={e => setForm({...form, discountPercent: parseInt(e.target.value)})}
                className="w-full px-3 py-2 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm" />
            </div>
            <div>
              <label className="text-xs text-[#8b949e] mb-1 block">Max Uses</label>
              <input type="number" min="1" value={form.maxUses} onChange={e => setForm({...form, maxUses: parseInt(e.target.value)})}
                className="w-full px-3 py-2 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm" />
            </div>
            <div>
              <label className="text-xs text-[#8b949e] mb-1 block">Expires (optional)</label>
              <input type="date" value={form.expiresAt} onChange={e => setForm({...form, expiresAt: e.target.value})}
                className="w-full px-3 py-2 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm" />
            </div>
          </div>
          <div>
            <label className="text-xs text-[#8b949e] mb-1.5 block">Applicable Packs <span className="text-[#484f58]">(none = all packs)</span></label>
            <div className="flex flex-wrap gap-2">
              {PACK_OPTIONS.map(p => {
                const selected = form.applicablePacks.includes(p)
                return (
                  <button key={p} type="button"
                    onClick={() => setForm({...form, applicablePacks: selected ? form.applicablePacks.filter(x => x !== p) : [...form.applicablePacks, p]})}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${selected ? "bg-[#f97316]/20 border-[#f97316]/50 text-[#f97316]" : "bg-[#0d1117] border-[#30363d] text-[#8b949e] hover:border-[#484f58]"}`}
                  >{p}</button>
                )
              })}
            </div>
          </div>
          <button onClick={create} disabled={creating} className="px-4 py-2 bg-[#f97316] text-white rounded-lg text-sm font-medium hover:bg-[#ea580c] disabled:opacity-50">
            {creating ? "Creating..." : "Create"}
          </button>
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-[#30363d] overflow-hidden">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-[#30363d] bg-[#161b22]">
              <th className="text-left px-4 py-3 text-[#8b949e] font-medium">Code</th>
              <th className="text-right px-4 py-3 text-[#8b949e] font-medium">Discount</th>
              <th className="text-left px-4 py-3 text-[#8b949e] font-medium">Packs</th>
              <th className="text-right px-4 py-3 text-[#8b949e] font-medium">Uses</th>
              <th className="text-left px-4 py-3 text-[#8b949e] font-medium">Active</th>
              <th className="px-4 py-3"></th>
            </tr></thead>
            <tbody>{promos.map(p => (
              <tr key={p.code} onClick={() => viewDetail(p.code)} className="border-b border-[#30363d]/50 hover:bg-[#161b22]/50 cursor-pointer">
                <td className="px-4 py-3 font-mono text-xs text-[#f97316]">{p.code}</td>
                <td className="px-4 py-3 text-right text-[#e6edf3]">{p.discountPercent}%</td>
                <td className="px-4 py-3 text-xs text-[#8b949e]">{p.applicablePacks?.length ? p.applicablePacks.join(", ") : "All"}</td>
                <td className="px-4 py-3 text-right text-[#8b949e]">{p.currentUses}/{p.maxUses}</td>
                <td className="px-4 py-3">{p.isActive ? <span className="text-green-400">Yes</span> : <span className="text-[#8b949e]">No</span>}</td>
                <td className="px-4 py-3">
                  {p.isActive && <button onClick={(e) => { e.stopPropagation(); deactivate(p.code) }} className="text-[#8b949e] hover:text-red-400"><Trash2 className="w-3.5 h-3.5" /></button>}
                </td>
              </tr>
            ))}</tbody>
          </table>
        </div>

        {detail && (
          <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-5">
            <h3 className="text-sm font-semibold text-[#e6edf3] mb-3">{detail.code} — Usage History</h3>
            {detail.usedBy?.length ? (
              <div className="space-y-2">
                {detail.usedBy.map((u, i) => (
                  <div key={i} className="flex justify-between text-xs px-3 py-2 rounded bg-[#0d1117] border border-[#30363d]">
                    <span className="text-[#8b949e]">{new Date(u.usedAt).toLocaleDateString()}</span>
                    <span className="text-[#e6edf3]">{u.packId} — ${u.originalPrice} → ${u.finalPrice}</span>
                  </div>
                ))}
              </div>
            ) : <p className="text-sm text-[#8b949e]">No usage yet</p>}
          </div>
        )}
      </div>
    </div>
  )
}
