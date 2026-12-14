"use client"

import { useState, useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
import { admin } from "@/lib/admin"
import { ArrowLeft, Shield, Ban, Coins, Crown } from "lucide-react"
import Link from "next/link"

export default function UserDetail() {
  const { id } = useParams()
  const router = useRouter()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState("")
  const [creditsToAdd, setCreditsToAdd] = useState("")

  const load = () => admin.userDetail(id).then(setData).catch(() => {}).finally(() => setLoading(false))
  useEffect(() => { load() }, [id])

  const action = async (name, body) => {
    setActionLoading(name)
    try {
      await admin.updateUser(id, body)
      await load()
    } catch {}
    setActionLoading("")
  }

  if (loading) return <div className="flex justify-center py-20"><div className="w-6 h-6 border-2 border-[#f97316] border-t-transparent rounded-full animate-spin" /></div>
  if (!data) return <div className="text-red-400">User not found</div>

  const u = data.user
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/admin-panel/users" className="text-[#8b949e] hover:text-[#e6edf3]"><ArrowLeft className="w-5 h-5" /></Link>
        <h1 className="text-2xl font-bold text-[#e6edf3]">{u.name}</h1>
        {u.isAdmin && <span className="px-2 py-0.5 text-[10px] font-bold bg-[#f97316]/15 text-[#f97316] rounded border border-[#f97316]/25">ADMIN</span>}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#e6edf3]">User Info</h3>
          <Info label="Email" value={u.email} />
          <Info label="Plan" value={u.plan} />
          <Info label="API Key" value={u.apiKey || "—"} />
          <Info label="Credits" value={(u.credits || 0).toLocaleString()} color="#22d3ee" />
          <Info label="Email Verified" value={u.emailVerified ? "Yes" : "No"} />
          <Info label="Status" value={u.isSuspended ? "Suspended" : u.isActive ? "Active" : "Inactive"} />
          <Info label="Registered" value={new Date(u.createdAt).toLocaleString()} />
          <Info label="Last Active" value={u.lastUsedAt ? new Date(u.lastUsedAt).toLocaleString() : "Never"} />
          <Info label="Total Requests" value={(data.totalRequests || 0).toLocaleString()} />
        </div>

        <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#e6edf3]">Actions</h3>
          <div className="space-y-2">
            <button onClick={() => action("suspend", { isSuspended: !u.isSuspended })}
              disabled={actionLoading === "suspend"}
              className="flex items-center gap-2 w-full px-4 py-2.5 rounded-lg border border-[#30363d] text-sm font-medium text-[#e6edf3] hover:bg-[#21262d] transition-colors disabled:opacity-50">
              <Ban className="w-4 h-4 text-red-400" />
              {u.isSuspended ? "Unsuspend User" : "Suspend User"}
            </button>
            <button onClick={() => action("admin", { isAdmin: !u.isAdmin })}
              disabled={actionLoading === "admin"}
              className="flex items-center gap-2 w-full px-4 py-2.5 rounded-lg border border-[#30363d] text-sm font-medium text-[#e6edf3] hover:bg-[#21262d] transition-colors disabled:opacity-50">
              <Crown className="w-4 h-4 text-[#f97316]" />
              {u.isAdmin ? "Remove Admin" : "Make Admin"}
            </button>
            <div className="flex gap-2">
              <input value={creditsToAdd} onChange={e => setCreditsToAdd(e.target.value)} placeholder="Amount"
                className="flex-1 px-3 py-2.5 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm focus:outline-none focus:border-[#f97316]" />
              <button onClick={() => { if (creditsToAdd) { action("credits", { addCredits: parseInt(creditsToAdd) }); setCreditsToAdd("") } }}
                disabled={actionLoading === "credits"}
                className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#22d3ee]/10 border border-[#22d3ee]/20 text-sm font-medium text-[#22d3ee] hover:bg-[#22d3ee]/20 transition-colors disabled:opacity-50">
                <Coins className="w-4 h-4" />Add Credits
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Payment History */}
      <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-5">
        <h3 className="text-sm font-semibold text-[#e6edf3] mb-3">Payment History ({data.payments?.length || 0})</h3>
        {data.payments?.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-[#30363d]">
                <th className="text-left px-3 py-2 text-[#8b949e] font-medium">Date</th>
                <th className="text-left px-3 py-2 text-[#8b949e] font-medium">Pack</th>
                <th className="text-left px-3 py-2 text-[#8b949e] font-medium">Chain</th>
                <th className="text-right px-3 py-2 text-[#8b949e] font-medium">Credits</th>
                <th className="text-left px-3 py-2 text-[#8b949e] font-medium">Status</th>
              </tr></thead>
              <tbody>{data.payments.map(p => (
                <tr key={p._id} className="border-b border-[#30363d]/50">
                  <td className="px-3 py-2 text-[#8b949e]">{new Date(p.createdAt).toLocaleDateString()}</td>
                  <td className="px-3 py-2 text-[#e6edf3]">${p.priceUsd}</td>
                  <td className="px-3 py-2 text-[#8b949e] uppercase">{p.chain}</td>
                  <td className="px-3 py-2 text-right text-[#22d3ee]">{(p.creditsGranted || 0).toLocaleString()}</td>
                  <td className="px-3 py-2"><StatusBadge status={p.status} /></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <p className="text-sm text-[#8b949e]">No payments</p>}
      </div>

      {/* Tickets */}
      <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-5">
        <h3 className="text-sm font-semibold text-[#e6edf3] mb-3">Tickets ({data.tickets?.length || 0})</h3>
        {data.tickets?.length ? (
          <div className="space-y-2">
            {data.tickets.map(t => (
              <div key={t._id} className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#0d1117] border border-[#30363d]">
                <div>
                  <span className="text-xs text-[#f97316] font-medium mr-2">{t.ticketId}</span>
                  <span className="text-sm text-[#e6edf3]">{t.subject}</span>
                </div>
                <StatusBadge status={t.status} />
              </div>
            ))}
          </div>
        ) : <p className="text-sm text-[#8b949e]">No tickets</p>}
      </div>
    </div>
  )
}

function Info({ label, value, color }) {
  return (
    <div className="flex justify-between text-sm">
      <span className="text-[#8b949e]">{label}</span>
      <span className={color ? "" : "text-[#e6edf3]"} style={color ? { color } : {}}>{value}</span>
    </div>
  )
}

function StatusBadge({ status }) {
  const colors = {
    confirmed: "text-green-400 bg-green-500/10 border-green-500/20",
    swept: "text-green-400 bg-green-500/10 border-green-500/20",
    credited: "text-green-400 bg-green-500/10 border-green-500/20",
    pending: "text-yellow-400 bg-yellow-500/10 border-yellow-500/20",
    expired: "text-[#8b949e] bg-[#8b949e]/10 border-[#30363d]",
    open: "text-yellow-400 bg-yellow-500/10 border-yellow-500/20",
    in_progress: "text-[#22d3ee] bg-[#22d3ee]/10 border-[#22d3ee]/20",
    resolved: "text-green-400 bg-green-500/10 border-green-500/20",
    closed: "text-[#8b949e] bg-[#8b949e]/10 border-[#30363d]",
  }
  return <span className={`px-2 py-0.5 text-xs rounded-full border ${colors[status] || colors.pending}`}>{status}</span>
}
