"use client"

import { useState, useEffect } from "react"
import { admin } from "@/lib/admin"
import { Plus, Pencil, Trash2, X, Star } from "lucide-react"

export default function AdminPacks() {
  const [packs, setPacks] = useState([])
  const [loading, setLoading] = useState(true)
  const [showCreate, setShowCreate] = useState(false)
  const [editPack, setEditPack] = useState(null)
  const [form, setForm] = useState({ packId: "", price: "", credits: "", label: "", popular: false, sortOrder: 0 })
  const [saving, setSaving] = useState(false)

  const load = () => admin.packs().then(setPacks).catch(() => {}).finally(() => setLoading(false))
  useEffect(() => { load() }, [])

  const resetForm = () => setForm({ packId: "", price: "", credits: "", label: "", popular: false, sortOrder: 0 })

  const create = async () => {
    setSaving(true)
    try {
      await admin.createPack({
        packId: form.packId,
        price: parseFloat(form.price),
        credits: parseInt(form.credits),
        label: form.label,
        popular: form.popular,
        sortOrder: parseInt(form.sortOrder) || 0,
      })
      setShowCreate(false)
      resetForm()
      load()
    } catch {}
    setSaving(false)
  }

  const startEdit = (p) => {
    setEditPack(p.packId)
    setForm({
      packId: p.packId,
      price: p.price.toString(),
      credits: p.credits.toString(),
      label: p.label,
      popular: p.popular,
      sortOrder: p.sortOrder || 0,
    })
  }

  const saveEdit = async () => {
    setSaving(true)
    try {
      await admin.updatePack(editPack, {
        price: parseFloat(form.price),
        credits: parseInt(form.credits),
        label: form.label,
        popular: form.popular,
        sortOrder: parseInt(form.sortOrder) || 0,
      })
      setEditPack(null)
      resetForm()
      load()
    } catch {}
    setSaving(false)
  }

  const deactivate = async (packId) => {
    await admin.deletePack(packId)
    load()
  }

  const toggleActive = async (p) => {
    await admin.updatePack(p.packId, { isActive: !p.isActive })
    load()
  }

  if (loading) return <div className="flex justify-center py-20"><div className="w-6 h-6 border-2 border-[#f97316] border-t-transparent rounded-full animate-spin" /></div>

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-[#e6edf3]">Credit Packs</h1>
        <button onClick={() => { setShowCreate(true); setEditPack(null); resetForm() }} className="flex items-center gap-2 px-4 py-2 bg-[#f97316] text-white rounded-lg text-sm font-medium hover:bg-[#ea580c]">
          <Plus className="w-4 h-4" />Create Pack
        </button>
      </div>

      {showCreate && (
        <div className="rounded-xl border border-[#f97316]/30 bg-[#161b22] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#e6edf3]">New Credit Pack</h3>
            <button onClick={() => setShowCreate(false)}><X className="w-4 h-4 text-[#8b949e]" /></button>
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs text-[#8b949e] mb-1 block">Pack ID</label>
              <input type="text" placeholder="pack_9" value={form.packId} onChange={e => setForm({...form, packId: e.target.value})}
                className="w-full px-3 py-2 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm" />
            </div>
            <div>
              <label className="text-xs text-[#8b949e] mb-1 block">Price ($)</label>
              <input type="number" step="0.01" placeholder="9.99" value={form.price} onChange={e => setForm({...form, price: e.target.value})}
                className="w-full px-3 py-2 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm" />
            </div>
            <div>
              <label className="text-xs text-[#8b949e] mb-1 block">Credits</label>
              <input type="number" placeholder="1000000" value={form.credits} onChange={e => setForm({...form, credits: e.target.value})}
                className="w-full px-3 py-2 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm" />
            </div>
            <div>
              <label className="text-xs text-[#8b949e] mb-1 block">Label</label>
              <input type="text" placeholder="1M" value={form.label} onChange={e => setForm({...form, label: e.target.value})}
                className="w-full px-3 py-2 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm" />
            </div>
            <div>
              <label className="text-xs text-[#8b949e] mb-1 block">Sort Order</label>
              <input type="number" value={form.sortOrder} onChange={e => setForm({...form, sortOrder: e.target.value})}
                className="w-full px-3 py-2 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm" />
            </div>
            <div className="flex items-end pb-1">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.popular} onChange={e => setForm({...form, popular: e.target.checked})}
                  className="rounded border-[#30363d] bg-[#0d1117] text-[#f97316]" />
                <span className="text-xs text-[#8b949e]">Popular</span>
              </label>
            </div>
          </div>
          <button onClick={create} disabled={saving} className="px-4 py-2 bg-[#f97316] text-white rounded-lg text-sm font-medium hover:bg-[#ea580c] disabled:opacity-50">
            {saving ? "Creating..." : "Create"}
          </button>
        </div>
      )}

      {editPack && (
        <div className="rounded-xl border border-[#22d3ee]/30 bg-[#161b22] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#e6edf3]">Edit Pack: {editPack}</h3>
            <button onClick={() => { setEditPack(null); resetForm() }}><X className="w-4 h-4 text-[#8b949e]" /></button>
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs text-[#8b949e] mb-1 block">Price ($)</label>
              <input type="number" step="0.01" value={form.price} onChange={e => setForm({...form, price: e.target.value})}
                className="w-full px-3 py-2 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm" />
            </div>
            <div>
              <label className="text-xs text-[#8b949e] mb-1 block">Credits</label>
              <input type="number" value={form.credits} onChange={e => setForm({...form, credits: e.target.value})}
                className="w-full px-3 py-2 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm" />
            </div>
            <div>
              <label className="text-xs text-[#8b949e] mb-1 block">Label</label>
              <input type="text" value={form.label} onChange={e => setForm({...form, label: e.target.value})}
                className="w-full px-3 py-2 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm" />
            </div>
            <div>
              <label className="text-xs text-[#8b949e] mb-1 block">Sort Order</label>
              <input type="number" value={form.sortOrder} onChange={e => setForm({...form, sortOrder: e.target.value})}
                className="w-full px-3 py-2 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm" />
            </div>
            <div className="flex items-end pb-1">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.popular} onChange={e => setForm({...form, popular: e.target.checked})}
                  className="rounded border-[#30363d] bg-[#0d1117] text-[#f97316]" />
                <span className="text-xs text-[#8b949e]">Popular</span>
              </label>
            </div>
          </div>
          <button onClick={saveEdit} disabled={saving} className="px-4 py-2 bg-[#22d3ee] text-[#0d1117] rounded-lg text-sm font-medium hover:bg-[#06b6d4] disabled:opacity-50">
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      )}

      <div className="rounded-xl border border-[#30363d] overflow-hidden">
        <table className="w-full text-sm">
          <thead><tr className="border-b border-[#30363d] bg-[#161b22]">
            <th className="text-left px-4 py-3 text-[#8b949e] font-medium">Pack ID</th>
            <th className="text-right px-4 py-3 text-[#8b949e] font-medium">Price</th>
            <th className="text-right px-4 py-3 text-[#8b949e] font-medium">Credits</th>
            <th className="text-left px-4 py-3 text-[#8b949e] font-medium">Label</th>
            <th className="text-center px-4 py-3 text-[#8b949e] font-medium">Popular</th>
            <th className="text-center px-4 py-3 text-[#8b949e] font-medium">Active</th>
            <th className="text-right px-4 py-3 text-[#8b949e] font-medium">Order</th>
            <th className="px-4 py-3"></th>
          </tr></thead>
          <tbody>{packs.map(p => (
            <tr key={p.packId} className="border-b border-[#30363d]/50 hover:bg-[#161b22]/50">
              <td className="px-4 py-3 font-mono text-xs text-[#22d3ee]">{p.packId}</td>
              <td className="px-4 py-3 text-right text-[#e6edf3]">${p.price}</td>
              <td className="px-4 py-3 text-right text-[#e6edf3]">{p.credits.toLocaleString()}</td>
              <td className="px-4 py-3 text-[#e6edf3]">{p.label}</td>
              <td className="px-4 py-3 text-center">
                {p.popular ? <Star className="w-4 h-4 text-[#d29922] mx-auto fill-[#d29922]" /> : <span className="text-[#8b949e]">-</span>}
              </td>
              <td className="px-4 py-3 text-center">
                <button onClick={() => toggleActive(p)} className={p.isActive ? "text-green-400 hover:text-green-300" : "text-[#8b949e] hover:text-[#e6edf3]"}>
                  {p.isActive ? "Yes" : "No"}
                </button>
              </td>
              <td className="px-4 py-3 text-right text-[#8b949e]">{p.sortOrder}</td>
              <td className="px-4 py-3 text-right">
                <div className="flex items-center justify-end gap-2">
                  <button onClick={() => startEdit(p)} className="text-[#8b949e] hover:text-[#22d3ee]"><Pencil className="w-3.5 h-3.5" /></button>
                  {p.isActive && <button onClick={() => deactivate(p.packId)} className="text-[#8b949e] hover:text-red-400"><Trash2 className="w-3.5 h-3.5" /></button>}
                </div>
              </td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  )
}
