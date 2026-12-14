"use client"

import { useState, useEffect } from "react"
import { admin } from "@/lib/admin"
import { Search, Ban, CheckCircle } from "lucide-react"

export default function AdminKeys() {
  const [keys, setKeys] = useState([])
  const [search, setSearch] = useState("")
  const [loading, setLoading] = useState(true)

  const load = () => admin.keys().then(setKeys).catch(() => {}).finally(() => setLoading(false))
  useEffect(() => { load() }, [])

  const toggle = async (id, isSuspended) => {
    await admin.updateKey(id, { isSuspended: !isSuspended, isActive: isSuspended })
    load()
  }

  const filtered = keys.filter(k =>
    k.key?.toLowerCase().includes(search.toLowerCase()) ||
    k.name?.toLowerCase().includes(search.toLowerCase()) ||
    k.ownerEmail?.toLowerCase().includes(search.toLowerCase())
  )

  if (loading) return <div className="flex justify-center py-20"><div className="w-6 h-6 border-2 border-[#f97316] border-t-transparent rounded-full animate-spin" /></div>

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-[#e6edf3]">API Keys</h1>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8b949e]" />
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search keys..."
          className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm focus:outline-none focus:border-[#f97316]" />
      </div>

      <div className="rounded-xl border border-[#30363d] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-[#30363d] bg-[#161b22]">
              <th className="text-left px-4 py-3 text-[#8b949e] font-medium">Key</th>
              <th className="text-left px-4 py-3 text-[#8b949e] font-medium">Owner</th>
              <th className="text-left px-4 py-3 text-[#8b949e] font-medium hidden md:table-cell">Limits</th>
              <th className="text-right px-4 py-3 text-[#8b949e] font-medium">Credits</th>
              <th className="text-left px-4 py-3 text-[#8b949e] font-medium hidden lg:table-cell">Created</th>
              <th className="text-left px-4 py-3 text-[#8b949e] font-medium">Status</th>
              <th className="px-4 py-3 text-[#8b949e] font-medium">Actions</th>
            </tr></thead>
            <tbody>{filtered.map(k => (
              <tr key={k._id} className="border-b border-[#30363d]/50 hover:bg-[#161b22]/50">
                <td className="px-4 py-3 font-mono text-xs text-[#e6edf3]">
                  <div>{k.key}</div>
                  {k.source === "users"
                    ? <span className="px-1.5 py-0.5 text-[10px] rounded bg-blue-500/10 text-blue-400 border border-blue-500/20">user</span>
                    : <span className="px-1.5 py-0.5 text-[10px] rounded bg-purple-500/10 text-purple-400 border border-purple-500/20">standalone</span>}
                </td>
                <td className="px-4 py-3">
                  <div className="text-[#c9d1d9]">{k.name || "—"}</div>
                  {k.ownerEmail && <div className="text-xs text-[#8b949e]">{k.ownerEmail}</div>}
                </td>
                <td className="px-4 py-3 text-[#8b949e] hidden md:table-cell text-xs">
                  <div>{k.rateLimit || 30} req/min · {k.burst || 3} burst</div>
                  <div className="text-[#6e7681]">${(k.totalSpent || 0).toFixed(2)} spent</div>
                </td>
                <td className="px-4 py-3 text-right text-[#22d3ee] font-medium">{(k.credits || 0).toLocaleString()}</td>
                <td className="px-4 py-3 text-[#8b949e] hidden lg:table-cell">{new Date(k.createdAt).toLocaleDateString()}</td>
                <td className="px-4 py-3">
                  {k.isSuspended ? <span className="px-2 py-0.5 text-xs rounded-full bg-red-500/10 text-red-400 border border-red-500/20">Suspended</span>
                    : <span className="px-2 py-0.5 text-xs rounded-full bg-green-500/10 text-green-400 border border-green-500/20">Active</span>}
                </td>
                <td className="px-4 py-3">
                  <button onClick={() => toggle(k._id, k.isSuspended)} className="text-[#8b949e] hover:text-[#e6edf3]">
                    {k.isSuspended ? <CheckCircle className="w-4 h-4 text-green-400" /> : <Ban className="w-4 h-4 text-red-400" />}
                  </button>
                </td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
