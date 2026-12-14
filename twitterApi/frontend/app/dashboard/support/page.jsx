"use client"

import { useAuth } from "@/lib/auth"
import { useState, useEffect, useCallback } from "react"
import { MessageSquare, Plus, ArrowLeft, Send, Loader2, AlertCircle } from "lucide-react"

const CATEGORIES = [
  { value: "payment", label: "Payment Issue" },
  { value: "technical", label: "Technical / API" },
  { value: "account", label: "Account" },
  { value: "other", label: "Other" },
]

function StatusBadge({ status }) {
  const styles = {
    open: "bg-[#22d3ee]/10 text-[#22d3ee] border-[#22d3ee]/20",
    in_progress: "bg-[#d29922]/10 text-[#d29922] border-[#d29922]/20",
    resolved: "bg-[#3fb950]/10 text-[#3fb950] border-[#3fb950]/20",
    closed: "bg-[#8b949e]/10 text-[#8b949e] border-[#8b949e]/20",
  }
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${styles[status] || styles.open}`}>
      {status?.replace("_", " ")}
    </span>
  )
}

function PriorityDot({ priority }) {
  const colors = { high: "bg-[#f85149]", medium: "bg-[#d29922]", low: "bg-[#8b949e]" }
  return <span className={`inline-block w-2 h-2 rounded-full ${colors[priority] || colors.medium}`} />
}

function timeAgo(date) {
  const seconds = Math.floor((Date.now() - new Date(date)) / 1000)
  if (seconds < 60) return "just now"
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

export default function SupportPage() {
  const { user } = useAuth()
  const [view, setView] = useState("list") // list, new, thread
  const [tickets, setTickets] = useState([])
  const [loading, setLoading] = useState(true)
  const [activeTicket, setActiveTicket] = useState(null)
  const [error, setError] = useState("")

  // New ticket form
  const [subject, setSubject] = useState("")
  const [category, setCategory] = useState("other")
  const [message, setMessage] = useState("")
  const [submitting, setSubmitting] = useState(false)

  // Reply
  const [reply, setReply] = useState("")
  const [replying, setReplying] = useState(false)

  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null
  const headers = useCallback(() => ({
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  }), [token])

  const fetchTickets = useCallback(async () => {
    if (!token) return
    try {
      const res = await fetch("/auth/tickets", { headers: headers() })
      const body = await res.json()
      if (body.status === "success") setTickets(body.data || [])
    } catch {}
    setLoading(false)
  }, [token, headers])

  useEffect(() => { fetchTickets() }, [fetchTickets])

  const openTicket = async (ticketId) => {
    try {
      const res = await fetch(`/auth/tickets/${ticketId}`, { headers: headers() })
      const body = await res.json()
      if (body.status === "success") {
        setActiveTicket(body.data)
        setView("thread")
      }
    } catch {}
  }

  const handleCreate = async (e) => {
    e.preventDefault()
    setError("")
    if (!subject.trim() || !message.trim()) { setError("Subject and message are required"); return }
    setSubmitting(true)
    try {
      const res = await fetch("/auth/tickets", {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({ subject, category, message }),
      })
      const body = await res.json()
      if (body.status === "success") {
        setSubject("")
        setCategory("other")
        setMessage("")
        setView("list")
        fetchTickets()
      } else {
        setError(body.error?.message || "Failed to create ticket")
      }
    } catch {
      setError("Network error")
    }
    setSubmitting(false)
  }

  const handleReply = async () => {
    if (!reply.trim() || !activeTicket) return
    setReplying(true)
    try {
      const res = await fetch(`/auth/tickets/${activeTicket.ticketId}/reply`, {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({ message: reply }),
      })
      const body = await res.json()
      if (body.status === "success") {
        setReply("")
        openTicket(activeTicket.ticketId)
        fetchTickets()
      }
    } catch {}
    setReplying(false)
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-white">Support</h1>
        {view === "list" && (
          <button
            onClick={() => { setView("new"); setError("") }}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#22d3ee] text-[#0d1117] text-sm font-semibold hover:bg-[#06b6d4] transition-colors"
          >
            <Plus className="w-4 h-4" />
            New Ticket
          </button>
        )}
        {(view === "new" || view === "thread") && (
          <button
            onClick={() => { setView("list"); setActiveTicket(null) }}
            className="flex items-center gap-1.5 text-sm text-[#8b949e] hover:text-[#e6edf3] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
        )}
      </div>

      {/* ── New Ticket Form ── */}
      {view === "new" && (
        <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-6">
          <h2 className="text-lg font-semibold text-white mb-4">Create a Ticket</h2>
          {error && (
            <div className="flex items-center gap-2 p-3 mb-4 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label className="text-sm font-medium text-[#e6edf3] mb-1.5 block">Subject</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-4 py-2.5 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm focus:outline-none focus:border-[#22d3ee] focus:ring-1 focus:ring-[#22d3ee] transition-colors"
                placeholder="Brief description of your issue"
                maxLength={200}
                required
              />
            </div>
            <div>
              <label className="text-sm font-medium text-[#e6edf3] mb-1.5 block">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-4 py-2.5 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm focus:outline-none focus:border-[#22d3ee] focus:ring-1 focus:ring-[#22d3ee] transition-colors"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-sm font-medium text-[#e6edf3] mb-1.5 block">Message</label>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={5}
                className="w-full px-4 py-2.5 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm focus:outline-none focus:border-[#22d3ee] focus:ring-1 focus:ring-[#22d3ee] transition-colors resize-none"
                placeholder="Describe your issue in detail..."
                maxLength={5000}
                required
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 bg-[#22d3ee] text-[#0d1117] font-semibold rounded-lg hover:bg-[#06b6d4] transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              Submit Ticket
            </button>
          </form>
        </div>
      )}

      {/* ── Ticket List ── */}
      {view === "list" && (
        <div className="rounded-xl border border-[#30363d] bg-[#161b22] overflow-hidden">
          {loading ? (
            <div className="py-12 text-center">
              <Loader2 className="w-5 h-5 text-[#8b949e] animate-spin mx-auto" />
            </div>
          ) : tickets.length === 0 ? (
            <div className="py-12 text-center">
              <MessageSquare className="w-8 h-8 text-[#30363d] mx-auto mb-3" />
              <p className="text-sm text-[#8b949e]">No tickets yet</p>
              <p className="text-xs text-[#8b949e] mt-1">Click &quot;New Ticket&quot; to get help</p>
            </div>
          ) : (
            <div className="divide-y divide-[#30363d]">
              {tickets.map((t) => (
                <button
                  key={t.ticketId}
                  onClick={() => openTicket(t.ticketId)}
                  className={`w-full flex items-center gap-4 px-5 py-4 text-left hover:bg-[#21262d] transition-colors ${t.unreadByUser ? "bg-[#22d3ee]/5" : ""}`}
                >
                  {t.unreadByUser ? (
                    <span className="w-2 h-2 rounded-full bg-[#22d3ee] shrink-0" />
                  ) : (
                    <PriorityDot priority={t.priority} />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="text-xs font-mono text-[#8b949e]">{t.ticketId}</span>
                      <StatusBadge status={t.status} />
                    </div>
                    <div className={`text-sm truncate ${t.unreadByUser ? "font-semibold text-white" : "font-medium text-[#e6edf3]"}`}>{t.subject}</div>
                  </div>
                  <div className="text-xs text-[#8b949e] shrink-0">{timeAgo(t.updatedAt || t.createdAt)}</div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Thread View ── */}
      {view === "thread" && activeTicket && (
        <div className="space-y-4">
          {/* Ticket header */}
          <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-5">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-xs font-mono text-[#8b949e]">{activeTicket.ticketId}</span>
              <StatusBadge status={activeTicket.status} />
              <span className="text-xs text-[#8b949e] capitalize">{activeTicket.category}</span>
            </div>
            <h2 className="text-lg font-semibold text-white">{activeTicket.subject}</h2>
            <p className="text-xs text-[#8b949e] mt-1">
              Opened {new Date(activeTicket.createdAt).toLocaleDateString("en-US", {
                month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit",
              })}
            </p>
          </div>

          {/* Messages */}
          <div className="space-y-3">
            {activeTicket.messages?.map((msg, i) => (
              <div
                key={i}
                className={`rounded-xl border p-4 ${
                  msg.from === "admin"
                    ? "border-[#22d3ee]/20 bg-[#22d3ee]/5 ml-4"
                    : "border-[#30363d] bg-[#161b22] mr-4"
                }`}
              >
                <div className="flex items-center gap-2 mb-2">
                  <span className={`text-xs font-semibold ${
                    msg.from === "admin" ? "text-[#22d3ee]" : "text-[#e6edf3]"
                  }`}>
                    {msg.from === "admin" ? "Support Team" : "You"}
                  </span>
                  <span className="text-xs text-[#8b949e]">
                    {new Date(msg.createdAt).toLocaleDateString("en-US", {
                      month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
                    })}
                  </span>
                </div>
                <p className="text-sm text-[#c9d1d9] whitespace-pre-wrap">{msg.message}</p>
              </div>
            ))}
          </div>

          {/* Reply box */}
          {activeTicket.status !== "closed" && (
            <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-4">
              <textarea
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                rows={3}
                className="w-full px-4 py-2.5 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm focus:outline-none focus:border-[#22d3ee] focus:ring-1 focus:ring-[#22d3ee] transition-colors resize-none mb-3"
                placeholder="Type your reply..."
                maxLength={5000}
              />
              <button
                onClick={handleReply}
                disabled={!reply.trim() || replying}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#22d3ee] text-[#0d1117] text-sm font-semibold hover:bg-[#06b6d4] transition-colors disabled:opacity-50"
              >
                {replying ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                Reply
              </button>
            </div>
          )}

          {activeTicket.status === "closed" && (
            <div className="text-center py-4 text-sm text-[#8b949e]">
              This ticket is closed. Open a new ticket if you need further help.
            </div>
          )}
        </div>
      )}
    </div>
  )
}
