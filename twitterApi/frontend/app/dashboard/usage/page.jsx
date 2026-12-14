"use client"

import { useState, useEffect } from "react"
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts"

export default function UsagePage() {
  const [range, setRange] = useState("7d")
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)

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

  const chartData = range === "7d" ? (stats?.chartData || []) : (stats?.monthlyChartData || [])
  const endpoints = stats?.endpoints || []

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-white">Usage</h1>
        <div className="flex rounded-lg border border-[#30363d] overflow-hidden">
          {[{ key: "7d", label: "Last 7 days" }, { key: "30d", label: "Last 30 days" }].map((r) => (
            <button
              key={r.key}
              onClick={() => setRange(r.key)}
              className={`px-3 py-1.5 text-xs font-medium transition-colors ${
                range === r.key ? "bg-[#22d3ee]/10 text-[#22d3ee]" : "text-[#8b949e] hover:text-[#e6edf3]"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-4">
          <h2 className="text-sm font-medium text-[#e6edf3] mb-4">Requests Over Time</h2>
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="colorReqU" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#22d3ee" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#30363d" />
                <XAxis dataKey="date" tick={{ fill: "#8b949e", fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: "#8b949e", fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ backgroundColor: "#161b22", border: "1px solid #30363d", borderRadius: "8px", color: "#e6edf3" }} />
                <Area type="monotone" dataKey="requests" stroke="#22d3ee" fill="url(#colorReqU)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[200px] flex items-center justify-center text-sm text-[#8b949e]">
              {loading ? "Loading..." : "No data yet"}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-4">
          <h2 className="text-sm font-medium text-[#e6edf3] mb-4">Credits Consumed</h2>
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#30363d" />
                <XAxis dataKey="date" tick={{ fill: "#8b949e", fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: "#8b949e", fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ backgroundColor: "#161b22", border: "1px solid #30363d", borderRadius: "8px", color: "#e6edf3" }} />
                <Bar dataKey="credits" fill="#22d3ee" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[200px] flex items-center justify-center text-sm text-[#8b949e]">
              {loading ? "Loading..." : "No data yet"}
            </div>
          )}
        </div>
      </div>

      {/* Endpoint breakdown */}
      <div className="rounded-xl border border-[#30363d] bg-[#161b22] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#30363d]">
          <h2 className="text-sm font-medium text-[#e6edf3]">Per-Endpoint Breakdown</h2>
        </div>
        {endpoints.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#30363d] bg-[#0d1117]/50">
                  <th className="text-left px-4 py-3 text-[#8b949e] font-medium">Endpoint</th>
                  <th className="text-right px-4 py-3 text-[#8b949e] font-medium">Calls</th>
                  <th className="text-right px-4 py-3 text-[#8b949e] font-medium">Credits</th>
                  <th className="text-right px-4 py-3 text-[#8b949e] font-medium">Avg Response</th>
                </tr>
              </thead>
              <tbody>
                {endpoints.map((ep) => (
                  <tr key={ep.endpoint} className="border-b border-[#30363d]/50 last:border-0">
                    <td className="px-4 py-3 font-mono text-xs text-[#e6edf3]">{ep.endpoint}</td>
                    <td className="px-4 py-3 text-right text-[#e6edf3]">{ep.calls}</td>
                    <td className="px-4 py-3 text-right text-[#22d3ee]">{ep.credits.toLocaleString()}</td>
                    <td className="px-4 py-3 text-right text-[#8b949e]">{ep.avgMs}ms</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="px-4 py-8 text-center text-sm text-[#8b949e]">
            {loading ? "Loading..." : "No usage data yet. Make API calls to see breakdown here."}
          </div>
        )}
      </div>
    </div>
  )
}
