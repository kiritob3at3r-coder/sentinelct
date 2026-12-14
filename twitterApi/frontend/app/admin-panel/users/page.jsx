"use client"

import { useState, useEffect } from "react"
import { admin } from "@/lib/admin"
import { Search, ChevronRight } from "lucide-react"
import Link from "next/link"

export default function AdminUsers() {
  const [users, setUsers] = useState([])
  const [search, setSearch] = useState("")
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    admin.users().then(setUsers).catch(() => {}).finally(() => setLoading(false))
  }, [])

  const filtered = users.filter(u =>
    u.email?.toLowerCase().includes(search.toLowerCase()) ||
    u.name?.toLowerCase().includes(search.toLowerCase())
  )

  if (loading) return <div className="flex justify-center py-20"><div className="w-6 h-6 border-2 border-[#f97316] border-t-transparent rounded-full animate-spin" /></div>

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-[#e6edf3]">Users</h1>
        <span className="text-sm text-[#8b949e]">{users.length} total</span>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8b949e]" />
        <input
          value={search} onChange={e => setSearch(e.target.value)}
          placeholder="Search by name or email..."
          className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm focus:outline-none focus:border-[#f97316]"
        />
      </div>

      <div className="rounded-xl border border-[#30363d] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#30363d] bg-[#161b22]">
                <th className="text-left px-4 py-3 text-[#8b949e] font-medium">Email</th>
                <th className="text-left px-4 py-3 text-[#8b949e] font-medium">Name</th>
                <th className="text-left px-4 py-3 text-[#8b949e] font-medium hidden md:table-cell">Registered</th>
                <th className="text-left px-4 py-3 text-[#8b949e] font-medium hidden lg:table-cell">Verified</th>
                <th className="text-right px-4 py-3 text-[#8b949e] font-medium">Credits</th>
                <th className="text-right px-4 py-3 text-[#8b949e] font-medium hidden md:table-cell">Requests</th>
                <th className="text-left px-4 py-3 text-[#8b949e] font-medium hidden lg:table-cell">Status</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(u => (
                <tr key={u._id} className="border-b border-[#30363d]/50 hover:bg-[#161b22]/50 transition-colors">
                  <td className="px-4 py-3 text-[#e6edf3]">{u.email}</td>
                  <td className="px-4 py-3 text-[#c9d1d9]">{u.name}</td>
                  <td className="px-4 py-3 text-[#8b949e] hidden md:table-cell">{new Date(u.createdAt).toLocaleDateString()}</td>
                  <td className="px-4 py-3 hidden lg:table-cell">
                    {u.emailVerified ? <span className="text-green-400">Yes</span> : <span className="text-[#8b949e]">No</span>}
                  </td>
                  <td className="px-4 py-3 text-right text-[#22d3ee] font-medium">{(u.credits || 0).toLocaleString()}</td>
                  <td className="px-4 py-3 text-right text-[#8b949e] hidden md:table-cell">{(u.totalRequests || 0).toLocaleString()}</td>
                  <td className="px-4 py-3 hidden lg:table-cell">
                    {u.isSuspended ? <span className="px-2 py-0.5 text-xs rounded-full bg-red-500/10 text-red-400 border border-red-500/20">Suspended</span>
                      : u.isActive ? <span className="px-2 py-0.5 text-xs rounded-full bg-green-500/10 text-green-400 border border-green-500/20">Active</span>
                      : <span className="px-2 py-0.5 text-xs rounded-full bg-[#8b949e]/10 text-[#8b949e] border border-[#30363d]">Inactive</span>}
                  </td>
                  <td className="px-4 py-3">
                    <Link href={`/admin-panel/users/${u._id}`} className="text-[#8b949e] hover:text-[#f97316]">
                      <ChevronRight className="w-4 h-4" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
