"use client"

import { useState, useEffect } from "react"
import { admin } from "@/lib/admin"
import { Users, UserPlus, Radio, DollarSign, Bell, Gem, TrendingUp } from "lucide-react"

function StatCard({ label, value, sub, icon: Icon, color = "#f97316" }) {
  return (
    <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-4">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs text-[#8b949e]">{label}</span>
        {Icon && <Icon className="w-4 h-4" style={{ color }} />}
      </div>
      <div className="text-xl font-bold text-[#e6edf3]">{value}</div>
      {sub && <div className="text-xs text-[#8b949e] mt-1">{sub}</div>}
    </div>
  )
}

function MiniChart({ data, dataKey, color = "#f97316", height = 60 }) {
  if (!data || data.length === 0) return null
  const values = data.map(d => d[dataKey] || 0)
  const max = Math.max(...values, 1)
  const w = 100 / values.length

  return (
    <div className="flex items-end gap-[2px]" style={{ height }}>
      {values.map((v, i) => (
        <div key={i} className="flex-1 rounded-t-sm transition-all" title={`${data[i].date}: ${v}`}
          style={{ height: `${Math.max((v / max) * 100, 2)}%`, backgroundColor: color, opacity: 0.8 }} />
      ))}
    </div>
  )
}

function PlanBadge({ plan }) {
  const c = {
    trial: "text-yellow-400 bg-yellow-500/10 border-yellow-500/20",
    starter: "text-blue-400 bg-blue-500/10 border-blue-500/20",
    hunter: "text-purple-400 bg-purple-500/10 border-purple-500/20",
    alpha: "text-[#f97316] bg-[#f97316]/10 border-[#f97316]/20",
    whale: "text-cyan-400 bg-cyan-500/10 border-cyan-500/20",
    expired: "text-red-400 bg-red-500/10 border-red-500/20",
    none: "text-[#8b949e] bg-[#8b949e]/10 border-[#30363d]",
  }
  return <span className={`px-2 py-0.5 text-[10px] rounded-full border font-medium ${c[plan] || c.none}`}>{plan || "none"}</span>
}

function StatusBadge({ status }) {
  const c = {
    confirmed: "text-green-400 bg-green-500/10 border-green-500/20",
    swept: "text-green-400 bg-green-500/10 border-green-500/20",
    credited: "text-green-400 bg-green-500/10 border-green-500/20",
    pending: "text-yellow-400 bg-yellow-500/10 border-yellow-500/20",
    expired: "text-[#8b949e] bg-[#8b949e]/10 border-[#30363d]",
  }
  return <span className={`px-2 py-0.5 text-[10px] rounded-full border ${c[status] || c.pending}`}>{status}</span>
}

export default function AdminTelegram() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    admin.telegram()
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  if (loading) return (
    <div className="flex justify-center py-20">
      <div className="w-6 h-6 border-2 border-[#f97316] border-t-transparent rounded-full animate-spin" />
    </div>
  )

  if (!data) return (
    <div className="text-center py-20 text-[#8b949e]">Failed to load Telegram bot stats</div>
  )

  const { users, accounts, alerts, revenue, charts, topTracked, recentUsers, recentPayments } = data

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-[#e6edf3]">Telegram Bot</h1>

      {/* Overview Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Users" value={users.total.toLocaleString()} sub={`+${users.today} today, +${users.week} this week`} icon={Users} color="#3fb950" />
        <StatCard label="Tracked Accounts" value={accounts.total.toLocaleString()} sub={`${accounts.active.toLocaleString()} active, ${accounts.uniqueUsernames.toLocaleString()} unique`} icon={Radio} color="#22d3ee" />
        <StatCard label="Total Alerts" value={alerts.total.toLocaleString()} sub={`${alerts.contracts.toLocaleString()} contracts detected`} icon={Bell} color="#f97316" />
        <StatCard label="Revenue (All Time)" value={`$${(revenue.total.revenue || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} sub={`${revenue.total.count} payments`} icon={DollarSign} color="#3fb950" />
      </div>

      {/* Revenue Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Today", val: revenue.today },
          { label: "This Week", val: revenue.week },
          { label: "This Month", val: revenue.month },
          { label: "Total Payments", val: { revenue: revenue.total.revenue, count: revenue.totalPayments } },
        ].map(s => (
          <div key={s.label} className="rounded-xl border border-[#30363d] bg-[#161b22] p-4">
            <div className="text-xs text-[#8b949e]">{s.label}</div>
            <div className="text-lg font-bold text-[#3fb950]">
              ${(s.val?.revenue || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div className="text-xs text-[#8b949e]">{s.val?.count || 0} payments</div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-4">
          <div className="text-sm font-medium text-[#e6edf3] mb-3">New Users (30d)</div>
          <MiniChart data={charts.users} dataKey="count" color="#3fb950" height={80} />
          <div className="flex justify-between text-[10px] text-[#484f58] mt-1">
            <span>{charts.users[0]?.date}</span>
            <span>{charts.users[charts.users.length - 1]?.date}</span>
          </div>
        </div>
        <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-4">
          <div className="text-sm font-medium text-[#e6edf3] mb-3">Revenue (30d)</div>
          <MiniChart data={charts.revenue} dataKey="revenue" color="#f97316" height={80} />
          <div className="flex justify-between text-[10px] text-[#484f58] mt-1">
            <span>{charts.revenue[0]?.date}</span>
            <span>{charts.revenue[charts.revenue.length - 1]?.date}</span>
          </div>
        </div>
      </div>

      {/* Plan Distribution + Alert Destinations */}
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-4">
          <div className="text-sm font-medium text-[#e6edf3] mb-3">Plan Distribution</div>
          <div className="space-y-2">
            {Object.entries(users.plans).sort((a, b) => b[1] - a[1]).map(([plan, count]) => (
              <div key={plan} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <PlanBadge plan={plan} />
                </div>
                <span className="text-sm text-[#e6edf3] font-medium">{count}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-4">
          <div className="text-sm font-medium text-[#e6edf3] mb-3">Alert Destinations</div>
          <div className="space-y-2">
            {Object.entries(users.destinations).sort((a, b) => b[1] - a[1]).map(([dest, count]) => {
              const labels = { dm: "Direct Message", custom_bot: "Custom Bot", group: "Group/Channel" }
              return (
                <div key={dest} className="flex items-center justify-between">
                  <span className="text-sm text-[#8b949e]">{labels[dest] || dest}</span>
                  <span className="text-sm text-[#e6edf3] font-medium">{count}</span>
                </div>
              )
            })}
          </div>
        </div>

        <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-4">
          <div className="text-sm font-medium text-[#e6edf3] mb-3">Top Tracked Accounts</div>
          <div className="space-y-1.5 max-h-[200px] overflow-y-auto">
            {topTracked.map((t, i) => (
              <div key={t._id} className="flex items-center justify-between text-sm">
                <span className="text-[#8b949e]">
                  <span className="text-[#484f58] mr-1.5">{i + 1}.</span>
                  <a href={`https://x.com/${t._id}`} target="_blank" rel="noopener noreferrer" className="text-[#58a6ff] hover:underline">@{t._id}</a>
                </span>
                <span className="text-[#e6edf3] font-medium">{t.subscribers} <span className="text-[#484f58] font-normal">subs</span></span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Users + Recent Payments */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-[#30363d] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#30363d] bg-[#161b22]">
            <span className="text-sm font-medium text-[#e6edf3]">Recent Users</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#30363d] bg-[#0d1117]">
                  <th className="text-left px-4 py-2 text-[#8b949e] font-medium">User</th>
                  <th className="text-left px-4 py-2 text-[#8b949e] font-medium">Plan</th>
                  <th className="text-right px-4 py-2 text-[#8b949e] font-medium">Accts</th>
                  <th className="text-left px-4 py-2 text-[#8b949e] font-medium hidden md:table-cell">Joined</th>
                </tr>
              </thead>
              <tbody>
                {recentUsers.map(u => (
                  <tr key={u.telegramId} className="border-b border-[#30363d]/50 hover:bg-[#161b22]/50">
                    <td className="px-4 py-2 text-[#c9d1d9]">
                      {u.username ? `@${u.username}` : u.firstName || `#${u.telegramId}`}
                    </td>
                    <td className="px-4 py-2"><PlanBadge plan={u.plan} /></td>
                    <td className="px-4 py-2 text-right text-[#22d3ee]">{u.trackedCount}/{u.totalAccountLimit}</td>
                    <td className="px-4 py-2 text-[#8b949e] hidden md:table-cell">{new Date(u.createdAt).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl border border-[#30363d] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#30363d] bg-[#161b22]">
            <span className="text-sm font-medium text-[#e6edf3]">Recent Payments</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#30363d] bg-[#0d1117]">
                  <th className="text-left px-4 py-2 text-[#8b949e] font-medium">User</th>
                  <th className="text-left px-4 py-2 text-[#8b949e] font-medium">Type</th>
                  <th className="text-right px-4 py-2 text-[#8b949e] font-medium">Amount</th>
                  <th className="text-left px-4 py-2 text-[#8b949e] font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {recentPayments.map((p, i) => (
                  <tr key={i} className="border-b border-[#30363d]/50 hover:bg-[#161b22]/50">
                    <td className="px-4 py-2 text-[#c9d1d9]">#{p.telegramUserId}</td>
                    <td className="px-4 py-2 text-[#8b949e]">{p.plan || p.type}</td>
                    <td className="px-4 py-2 text-right text-[#3fb950]">${p.priceUsd}</td>
                    <td className="px-4 py-2"><StatusBadge status={p.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
