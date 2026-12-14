"use client"

import { useState, useEffect } from "react"
import { admin } from "@/lib/admin"
import { Search, Send, ChevronLeft } from "lucide-react"

function StatusBadge({ status }) {
  const c = { open: "text-yellow-400 bg-yellow-500/10 border-yellow-500/20", in_progress: "text-[#22d3ee] bg-[#22d3ee]/10 border-[#22d3ee]/20", resolved: "text-green-400 bg-green-500/10 border-green-500/20", closed: "text-[#8b949e] bg-[#8b949e]/10 border-[#30363d]" }
  return <span className={`px-2 py-0.5 text-xs rounded-full border ${c[status] || c.open}`}>{status}</span>
}

function PriorityBadge({ priority }) {
  const c = { high: "text-red-400", medium: "text-yellow-400", low: "text-[#8b949e]" }
  return <span className={`text-xs font-medium ${c[priority] || c.medium}`}>{priority}</span>
}

export default function AdminTickets() {
  const [tickets, setTickets] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState({})
  const [selected, setSelected] = useState(null)
  const [detail, setDetail] = useState(null)
  const [reply, setReply] = useState("")
  const [sending, setSending] = useState(false)

  const load = () => admin.tickets(filter).then(setTickets).catch(() => {}).finally(() => setLoading(false))
  useEffect(() => { load() }, [filter])

  const openTicket = async (ticketId) => {
    setSelected(ticketId)
    const d = await admin.ticketDetail(ticketId)
    setDetail(d)
  }

  const sendReply = async () => {
    if (!reply.trim()) return
    setSending(true)
    try {
      await admin.ticketReply(selected, reply)
      setReply("")
      const d = await admin.ticketDetail(selected)
      setDetail(d)
    } catch {}
    setSending(false)
  }

  const updateStatus = async (status) => {
    await admin.ticketUpdate(selected, { status })
    const d = await admin.ticketDetail(selected)
    setDetail(d)
    load()
  }

  const updatePriority = async (priority) => {
    await admin.ticketUpdate(selected, { priority })
    const d = await admin.ticketDetail(selected)
    setDetail(d)
  }

  if (selected && detail) {
    return (
      <div className="space-y-4">
        <button onClick={() => { setSelected(null); setDetail(null) }} className="flex items-center gap-1 text-sm text-[#8b949e] hover:text-[#e6edf3]">
          <ChevronLeft className="w-4 h-4" />Back to tickets
        </button>

        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-xl font-bold text-[#e6edf3]">{detail.ticketId}</h1>
          <StatusBadge status={detail.status} />
          <PriorityBadge priority={detail.priority} />
        </div>
        <p className="text-sm text-[#8b949e]">{detail.userEmail} — {detail.subject}</p>

        <div className="flex gap-2 flex-wrap">
          {["open", "in_progress", "resolved", "closed"].map(s => (
            <button key={s} onClick={() => updateStatus(s)}
              className={`px-3 py-1.5 text-xs rounded-lg border transition-colors ${detail.status === s ? "border-[#f97316] text-[#f97316] bg-[#f97316]/10" : "border-[#30363d] text-[#8b949e] hover:text-[#e6edf3]"}`}>
              {s.replace("_", " ")}
            </button>
          ))}
          <div className="w-px h-6 bg-[#30363d] self-center" />
          {["low", "medium", "high"].map(p => (
            <button key={p} onClick={() => updatePriority(p)}
              className={`px-3 py-1.5 text-xs rounded-lg border transition-colors ${detail.priority === p ? "border-[#f97316] text-[#f97316] bg-[#f97316]/10" : "border-[#30363d] text-[#8b949e] hover:text-[#e6edf3]"}`}>
              {p}
            </button>
          ))}
        </div>

        <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-5 space-y-4 max-h-[500px] overflow-y-auto">
          {detail.messages?.map((m, i) => (
            <div key={i} className={`flex ${m.from === "admin" ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[80%] rounded-xl px-4 py-3 text-sm ${m.from === "admin" ? "bg-[#f97316]/10 border border-[#f97316]/20 text-[#e6edf3]" : "bg-[#0d1117] border border-[#30363d] text-[#c9d1d9]"}`}>
                <div className="text-[10px] text-[#8b949e] mb-1">{m.from === "admin" ? "Admin" : "User"} — {new Date(m.createdAt).toLocaleString()}</div>
                <p className="whitespace-pre-wrap">{m.message}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="flex gap-2">
          <textarea value={reply} onChange={e => setReply(e.target.value)} placeholder="Type your reply..."
            className="flex-1 px-4 py-3 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm focus:outline-none focus:border-[#f97316] min-h-[80px] resize-none" />
          <button onClick={sendReply} disabled={sending || !reply.trim()}
            className="self-end px-4 py-3 bg-[#f97316] text-white rounded-lg hover:bg-[#ea580c] transition-colors disabled:opacity-50">
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    )
  }

  if (loading) return <div className="flex justify-center py-20"><div className="w-6 h-6 border-2 border-[#f97316] border-t-transparent rounded-full animate-spin" /></div>

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-[#e6edf3]">Tickets</h1>

      <div className="flex gap-2 flex-wrap">
        {[{ label: "All", val: {} }, { label: "Open", val: { status: "open" } }, { label: "In Progress", val: { status: "in_progress" } }, { label: "Resolved", val: { status: "resolved" } }].map(f => (
          <button key={f.label} onClick={() => setFilter(f.val)}
            className={`px-3 py-1.5 text-xs rounded-lg border transition-colors ${JSON.stringify(filter) === JSON.stringify(f.val) ? "border-[#f97316] text-[#f97316] bg-[#f97316]/10" : "border-[#30363d] text-[#8b949e] hover:text-[#e6edf3]"}`}>
            {f.label}
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-[#30363d] overflow-hidden">
        <table className="w-full text-sm">
          <thead><tr className="border-b border-[#30363d] bg-[#161b22]">
            <th className="text-left px-4 py-3 text-[#8b949e] font-medium">ID</th>
            <th className="text-left px-4 py-3 text-[#8b949e] font-medium">Subject</th>
            <th className="text-left px-4 py-3 text-[#8b949e] font-medium hidden md:table-cell">User</th>
            <th className="text-left px-4 py-3 text-[#8b949e] font-medium hidden lg:table-cell">Category</th>
            <th className="text-left px-4 py-3 text-[#8b949e] font-medium">Status</th>
            <th className="text-left px-4 py-3 text-[#8b949e] font-medium hidden md:table-cell">Priority</th>
            <th className="text-left px-4 py-3 text-[#8b949e] font-medium hidden lg:table-cell">Created</th>
          </tr></thead>
          <tbody>{tickets.map(t => (
            <tr key={t._id} onClick={() => openTicket(t.ticketId)} className={`border-b border-[#30363d]/50 hover:bg-[#161b22]/50 cursor-pointer ${t.unreadByAdmin ? "bg-[#f97316]/5" : ""}`}>
              <td className="px-4 py-3 text-[#f97316] font-medium flex items-center gap-2">
                {t.unreadByAdmin && <span className="w-2 h-2 rounded-full bg-[#f97316] shrink-0" />}
                {t.ticketId}
              </td>
              <td className={`px-4 py-3 ${t.unreadByAdmin ? "text-[#e6edf3] font-semibold" : "text-[#e6edf3]"}`}>{t.subject}</td>
              <td className="px-4 py-3 text-[#8b949e] hidden md:table-cell">{t.userEmail}</td>
              <td className="px-4 py-3 text-[#8b949e] hidden lg:table-cell capitalize">{t.category}</td>
              <td className="px-4 py-3"><StatusBadge status={t.status} /></td>
              <td className="px-4 py-3 hidden md:table-cell"><PriorityBadge priority={t.priority} /></td>
              <td className="px-4 py-3 text-[#8b949e] hidden lg:table-cell">{new Date(t.createdAt).toLocaleDateString()}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  )
}
