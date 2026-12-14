"use client"

import { useState, useEffect } from "react"
import { admin } from "@/lib/admin"
import { Users, DollarSign, Key, Zap, Radio, Activity, Globe, BarChart3 } from "lucide-react"

function StatCard({ icon: Icon, label, value, color = "#22d3ee" }) {
  return (
    <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-4">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg flex items-center justify-center" style={{ background: `${color}15` }}>
          <Icon className="w-4.5 h-4.5" style={{ color }} />
        </div>
        <div>
          <div className="text-xs text-[#8b949e]">{label}</div>
          <div className="text-lg font-bold text-[#e6edf3]">{value}</div>
        </div>
      </div>
    </div>
  )
}

function MiniChart({ data, dataKey, color = "#22d3ee", height = 120 }) {
  if (!data || data.length === 0) return <div className="text-xs text-[#8b949e]">No data</div>
  const max = Math.max(...data.map(d => d[dataKey]), 1)
  const barW = Math.max(100 / data.length - 1, 2)
  return (
    <div className="flex items-end gap-[2px]" style={{ height }}>
      {data.map((d, i) => (
        <div key={i} className="flex-1 group relative">
          <div
            className="w-full rounded-t transition-all"
            style={{ height: `${Math.max((d[dataKey] / max) * height, 2)}px`, background: color, opacity: 0.8 }}
          />
          <div className="absolute bottom-full mb-1 left-1/2 -translate-x-1/2 hidden group-hover:block bg-[#0d1117] border border-[#30363d] px-2 py-1 rounded text-[10px] text-[#e6edf3] whitespace-nowrap z-10">
            {d.date}: {typeof d[dataKey] === 'number' && dataKey === 'revenue' ? `$${d[dataKey].toFixed(2)}` : d[dataKey]}
          </div>
        </div>
      ))}
    </div>
  )
}

export default function AdminOverview() {
  const [data, setData] = useState(null)
  const [error, setError] = useState("")

  useEffect(() => {
    admin.overview().then(setData).catch(e => setError(e.message))
  }, [])

  if (error) return <div className="text-red-400 text-sm">{error}</div>
  if (!data) return <div className="flex justify-center py-20"><div className="w-6 h-6 border-2 border-[#f97316] border-t-transparent rounded-full animate-spin" /></div>

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-[#e6edf3]">Overview</h1>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={Users} label="Total Users" value={data.totalUsers} color="#8b5cf6" />
        <StatCard icon={DollarSign} label="Total Revenue" value={`$${(data.totalRevenue || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} color="#3fb950" />
        <StatCard icon={Key} label="Active API Keys" value={data.activeApiKeys} color="#22d3ee" />
        <StatCard icon={Zap} label="Credits Sold" value={(data.totalCreditsSold || 0).toLocaleString()} color="#f97316" />
        <StatCard icon={BarChart3} label="Requests Today" value={(data.requestsToday || 0).toLocaleString()} color="#22d3ee" />
        <StatCard icon={Radio} label="Active Streams" value={data.activeStreams || 0} color="#8b5cf6" />
        <StatCard icon={Activity} label="Health Score" value={`${data.healthScore}/100`} color={data.healthScore >= 50 ? "#3fb950" : "#f85149"} />
        <StatCard icon={Globe} label="Twitter Accounts" value={`${data.accounts?.active || 0}/${data.accounts?.total || 0}`} color="#f97316" />
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-5">
          <h3 className="text-sm font-semibold text-[#e6edf3] mb-4">Revenue (30 days)</h3>
          <MiniChart data={data.revenueChart} dataKey="revenue" color="#3fb950" />
        </div>
        <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-5">
          <h3 className="text-sm font-semibold text-[#e6edf3] mb-4">Requests (7 days)</h3>
          <MiniChart data={data.requestsChart} dataKey="requests" color="#22d3ee" />
        </div>
        <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-5">
          <h3 className="text-sm font-semibold text-[#e6edf3] mb-4">New Users (30 days)</h3>
          <MiniChart data={data.usersChart} dataKey="users" color="#8b5cf6" />
        </div>
      </div>
    </div>
  )
}
