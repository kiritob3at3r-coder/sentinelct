"use client"

import { useAuth } from "@/lib/auth"
import { useState, useEffect } from "react"
import { CreditCard, Activity, Radio, CheckCircle, Mail, Loader2, Gauge } from "lucide-react"
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts"

export default function DashboardHome() {
  const { user, fetchUser } = useAuth()
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [verifyLoading, setVerifyLoading] = useState(false)
  const [verifySent, setVerifySent] = useState(false)

  useEffect(() => {
    const token = localStorage.getItem("token")
    if (!token) return
    fetch("/auth/dashboard-stats", {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((body) => {
        if (body.status === "success") setStats(body.data)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const credits = user?.credits || 0
  const chartData = stats?.chartData || []
  const activity = stats?.activity || []

  const rateLimit = user?.rateLimit || 30
  const totalSpent = user?.totalSpent || 0

  const cards = [
    { label: "Credit Balance", value: credits.toLocaleString(), icon: CreditCard, color: "text-[#22d3ee]" },
    { label: "Requests Today", value: loading ? "—" : (stats?.requestsToday || 0).toString(), icon: Activity, color: "text-green-400" },
    { label: "Credits Today", value: loading ? "—" : (stats?.creditsToday || 0).toLocaleString(), icon: Radio, color: "text-yellow-400" },
    { label: "Rate Limit", value: `${rateLimit.toLocaleString()}/min`, icon: Gauge, color: "text-purple-400", sub: `$${totalSpent.toLocaleString()} spent` },
  ]

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">
        Hello, <span className="text-[#22d3ee]">{user?.name || "Developer"}</span>
      </h1>

      {/* Email verification banner */}
      {user && !user.emailVerified && (
        <div className="flex items-center justify-between p-4 rounded-xl border border-yellow-500/30 bg-yellow-500/5">
          <div className="flex items-center gap-3">
            <Mail className="w-5 h-5 text-yellow-400 shrink-0" />
            <div>
              <p className="text-sm font-medium text-[#e6edf3]">Verify your email address</p>
              <p className="text-xs text-[#8b949e]">Check your inbox for a verification link, or click resend.</p>
            </div>
          </div>
          <button
            disabled={verifyLoading || verifySent}
            onClick={async () => {
              setVerifyLoading(true)
              try {
                const token = localStorage.getItem("token")
                await fetch("/auth/send-verification", {
                  method: "POST",
                  headers: { Authorization: `Bearer ${token}` },
                })
                setVerifySent(true)
              } catch {}
              setVerifyLoading(false)
            }}
            className="shrink-0 px-3 py-1.5 text-xs font-medium rounded-lg bg-yellow-500/20 text-yellow-300 hover:bg-yellow-500/30 transition-colors disabled:opacity-50"
          >
            {verifyLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : verifySent ? "Sent!" : "Resend"}
          </button>
        </div>
      )}

      {user && user.emailVerified && (
        <div className="flex items-center gap-2 text-sm text-green-400">
          <CheckCircle className="w-4 h-4" />
          Email verified
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((s) => (
          <div key={s.label} className="p-4 rounded-xl border border-[#30363d] bg-[#161b22]">
            <div className="flex items-center gap-2 mb-2">
              <s.icon className={`w-4 h-4 ${s.color}`} />
              <span className="text-xs text-[#8b949e]">{s.label}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xl font-bold text-white">{s.value}</span>
            </div>
            {s.sub && <div className="text-[10px] text-[#8b949e] mt-0.5">{s.sub}</div>}
          </div>
        ))}
      </div>

      {/* Chart */}
      <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-4">
        <h2 className="text-sm font-medium text-[#e6edf3] mb-4">Requests — Last 7 Days</h2>
        {chartData.length > 0 ? (
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="colorReq" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#22d3ee" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#30363d" />
              <XAxis dataKey="date" tick={{ fill: "#8b949e", fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: "#8b949e", fontSize: 12 }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{ backgroundColor: "#161b22", border: "1px solid #30363d", borderRadius: "8px", color: "#e6edf3" }}
                labelStyle={{ color: "#8b949e" }}
              />
              <Area type="monotone" dataKey="requests" stroke="#22d3ee" fill="url(#colorReq)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-[220px] flex items-center justify-center text-sm text-[#8b949e]">
            {loading ? "Loading..." : "No requests yet. Make your first API call to see data here."}
          </div>
        )}
      </div>

      {/* Recent Activity */}
      <div className="rounded-xl border border-[#30363d] bg-[#161b22] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#30363d]">
          <h2 className="text-sm font-medium text-[#e6edf3]">Recent Activity</h2>
        </div>
        {activity.length > 0 ? (
          <div className="divide-y divide-[#30363d]/50">
            {activity.map((a, i) => (
              <div key={i} className="px-4 py-3 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <code className="text-xs text-[#e6edf3] font-mono">{a.endpoint}</code>
                  <span className="text-xs text-[#8b949e]">{a.time}</span>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-xs text-[#8b949e]">{a.responseTime}ms</span>
                  <span className="text-xs text-[#22d3ee]">{a.credits} credits</span>
                  <span className={`px-1.5 py-0.5 text-[10px] font-bold rounded ${
                    a.status >= 200 && a.status < 300
                      ? "bg-green-500/10 text-green-400"
                      : "bg-red-500/10 text-red-400"
                  }`}>
                    {a.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="px-4 py-8 text-center text-sm text-[#8b949e]">
            {loading ? "Loading..." : "No activity yet. Make an API call to see it here."}
          </div>
        )}
      </div>
    </div>
  )
}
