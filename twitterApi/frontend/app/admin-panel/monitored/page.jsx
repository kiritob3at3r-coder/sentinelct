"use client"

import { useState, useEffect } from "react"
import { admin } from "@/lib/admin"
import { Plus, Trash2, Upload, X, Search } from "lucide-react"

export default function AdminMonitored() {
  const [accounts, setAccounts] = useState([])
  const [search, setSearch] = useState("")
  const [loading, setLoading] = useState(true)
  const [showAdd, setShowAdd] = useState(false)
  const [showBulk, setShowBulk] = useState(false)
  const [username, setUsername] = useState("")
  const [bulkText, setBulkText] = useState("")
  const [adding, setAdding] = useState(false)

  const load = () => admin.monitored().then(setAccounts).catch(() => {}).finally(() => setLoading(false))
  useEffect(() => { load() }, [])

  const addAccount = async () => {
    if (!username.trim()) return
    setAdding(true)
    try {
      await admin.addMonitored(username.trim())
      setUsername("")
      setShowAdd(false)
      load()
    } catch {}
    setAdding(false)
  }

  const bulkAdd = async () => {
    const usernames = bulkText.split(/[\n,]+/).map(u => u.trim()).filter(Boolean)
    if (!usernames.length) return
    setAdding(true)
    try {
      await admin.bulkAddMonitored(usernames)
      setBulkText("")
      setShowBulk(false)
      load()
    } catch {}
    setAdding(false)
  }

  const remove = async (u) => {
    await admin.removeMonitored(u)
    load()
  }

  const filtered = accounts.filter(a =>
    a.username?.toLowerCase().includes(search.toLowerCase())
  )

  const activeCount = accounts.filter(a => a.isActive).length
  const inactiveCount = accounts.length - activeCount

  if (loading) return <div className="flex justify-center py-20"><div className="w-6 h-6 border-2 border-[#f97316] border-t-transparent rounded-full animate-spin" /></div>

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="text-2xl font-bold text-[#e6edf3]">Monitored Accounts</h1>
        <div className="flex gap-2">
          <button onClick={() => { setShowBulk(true); setShowAdd(false) }} className="flex items-center gap-2 px-3 py-2 border border-[#30363d] text-[#8b949e] hover:text-[#e6edf3] rounded-lg text-sm transition-colors">
            <Upload className="w-4 h-4" />Bulk Add
          </button>
          <button onClick={() => { setShowAdd(true); setShowBulk(false) }} className="flex items-center gap-2 px-4 py-2 bg-[#f97316] text-white rounded-lg text-sm font-medium hover:bg-[#ea580c]">
            <Plus className="w-4 h-4" />Add Account
          </button>
        </div>
      </div>

      <div className="flex gap-4 text-sm">
        <span className="text-[#8b949e]">Total: <span className="text-[#e6edf3] font-medium">{accounts.length}</span></span>
        <span className="text-[#8b949e]">Active: <span className="text-green-400 font-medium">{activeCount}</span></span>
        <span className="text-[#8b949e]">Inactive: <span className="text-[#8b949e] font-medium">{inactiveCount}</span></span>
      </div>

      {showAdd && (
        <div className="rounded-xl border border-[#f97316]/30 bg-[#161b22] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#e6edf3]">Add Account</h3>
            <button onClick={() => setShowAdd(false)}><X className="w-4 h-4 text-[#8b949e]" /></button>
          </div>
          <div className="flex gap-2">
            <input value={username} onChange={e => setUsername(e.target.value)} placeholder="@username"
              onKeyDown={e => e.key === "Enter" && addAccount()}
              className="flex-1 px-3 py-2 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm focus:outline-none focus:border-[#f97316]" />
            <button onClick={addAccount} disabled={adding} className="px-4 py-2 bg-[#f97316] text-white rounded-lg text-sm font-medium hover:bg-[#ea580c] disabled:opacity-50">
              {adding ? "Adding..." : "Add"}
            </button>
          </div>
        </div>
      )}

      {showBulk && (
        <div className="rounded-xl border border-[#f97316]/30 bg-[#161b22] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#e6edf3]">Bulk Add Accounts</h3>
            <button onClick={() => setShowBulk(false)}><X className="w-4 h-4 text-[#8b949e]" /></button>
          </div>
          <textarea value={bulkText} onChange={e => setBulkText(e.target.value)} placeholder="Enter usernames separated by commas or newlines..."
            className="w-full px-3 py-2 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm focus:outline-none focus:border-[#f97316] min-h-[100px] resize-none" />
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#8b949e]">{bulkText.split(/[\n,]+/).map(u => u.trim()).filter(Boolean).length} usernames</span>
            <button onClick={bulkAdd} disabled={adding} className="px-4 py-2 bg-[#f97316] text-white rounded-lg text-sm font-medium hover:bg-[#ea580c] disabled:opacity-50">
              {adding ? "Adding..." : "Add All"}
            </button>
          </div>
        </div>
      )}

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8b949e]" />
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search accounts..."
          className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm focus:outline-none focus:border-[#f97316]" />
      </div>

      <div className="rounded-xl border border-[#30363d] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-[#30363d] bg-[#161b22]">
              <th className="text-left px-4 py-3 text-[#8b949e] font-medium">Username</th>
              <th className="text-left px-4 py-3 text-[#8b949e] font-medium hidden md:table-cell">Source</th>
              <th className="text-left px-4 py-3 text-[#8b949e] font-medium hidden md:table-cell">List</th>
              <th className="text-right px-4 py-3 text-[#8b949e] font-medium hidden lg:table-cell">Subscribers</th>
              <th className="text-left px-4 py-3 text-[#8b949e] font-medium">Status</th>
              <th className="text-left px-4 py-3 text-[#8b949e] font-medium hidden lg:table-cell">Added</th>
              <th className="px-4 py-3"></th>
            </tr></thead>
            <tbody>{filtered.map(a => (
              <tr key={a._id} className="border-b border-[#30363d]/50 hover:bg-[#161b22]/50">
                <td className="px-4 py-3 font-mono text-xs text-[#e6edf3]">@{a.username}</td>
                <td className="px-4 py-3 hidden md:table-cell">
                  <span className={`text-xs font-medium ${a.source === "admin" ? "text-[#f97316]" : "text-[#8b949e]"}`}>{a.source || "stream"}</span>
                </td>
                <td className="px-4 py-3 text-xs text-[#8b949e] hidden md:table-cell">{a.listId || "—"}</td>
                <td className="px-4 py-3 text-right text-[#8b949e] hidden lg:table-cell">{a.subscriberCount || a.subscribers?.length || 0}</td>
                <td className="px-4 py-3">
                  {a.isActive
                    ? <span className="px-2 py-0.5 text-xs rounded-full bg-green-500/10 text-green-400 border border-green-500/20">Active</span>
                    : <span className="px-2 py-0.5 text-xs rounded-full bg-[#8b949e]/10 text-[#8b949e] border border-[#30363d]">Inactive</span>}
                </td>
                <td className="px-4 py-3 text-[#8b949e] text-xs hidden lg:table-cell">{new Date(a.createdAt).toLocaleDateString()}</td>
                <td className="px-4 py-3">
                  {a.isActive && (
                    <button onClick={() => remove(a.username)} className="text-[#8b949e] hover:text-red-400">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
