"use client"

import { useState, useEffect } from "react"
import { admin } from "@/lib/admin"
import { Activity, Database, Server, Radio, Eye, FileText, Clock } from "lucide-react"

function ScoreGauge({ score }) {
  const color = score >= 75 ? "#3fb950" : score >= 50 ? "#f97316" : "#f85149"
  const rotation = (score / 100) * 180 - 90
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative w-40 h-20 overflow-hidden">
        <div className="absolute inset-0 rounded-t-full border-[6px] border-[#30363d]" />
        <div className="absolute bottom-0 left-1/2 w-1 h-16 origin-bottom rounded-full" style={{ background: color, transform: `translateX(-50%) rotate(${rotation}deg)` }} />
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-[#0d1117] border-2" style={{ borderColor: color }} />
      </div>
      <div className="text-3xl font-bold" style={{ color }}>{score}</div>
      <div className="text-xs text-[#8b949e]">Health Score</div>
    </div>
  )
}

export default function AdminHealth() {
  const [health, setHealth] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    admin.health().then(setHealth).catch(() => {}).finally(() => setLoading(false))
  }, [])

  if (loading) return <div className="flex justify-center py-20"><div className="w-6 h-6 border-2 border-[#f97316] border-t-transparent rounded-full animate-spin" /></div>
  if (!health) return <div className="text-red-400">Failed to load health data</div>

  const statusColor = { healthy: "#3fb950", degraded: "#f97316", critical: "#f85149" }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-[#e6edf3]">System Health</h1>
        <span className="px-3 py-1 text-xs font-semibold rounded-full border" style={{
          color: statusColor[health.status] || "#8b949e",
          background: (statusColor[health.status] || "#8b949e") + "15",
          borderColor: (statusColor[health.status] || "#8b949e") + "30",
        }}>{health.status?.toUpperCase()}</span>
      </div>

      <div className="flex justify-center py-4">
        <ScoreGauge score={health.healthScore || 0} />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={Database} label="MongoDB" value={health.mongodb || "unknown"} color={health.mongodb === "connected" ? "#3fb950" : "#f85149"} />
        <StatCard icon={Server} label="Redis" value={health.redis || "unknown"} color={health.redis === "connected" ? "#3fb950" : "#f85149"} />
        <StatCard icon={Clock} label="Uptime" value={formatUptime(health.uptime || 0)} />
        <StatCard icon={FileText} label="Pending Requests" value={health.pendingScrapeRequests || 0} color={health.pendingScrapeRequests > 10 ? "#f97316" : "#3fb950"} />
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#e6edf3] flex items-center gap-2"><Activity className="w-4 h-4 text-[#f97316]" />Twitter Accounts</h3>
          <div className="grid grid-cols-3 gap-3">
            <MiniStat label="Total" value={health.accounts?.total || 0} />
            <MiniStat label="Active" value={health.accounts?.active || 0} color="#3fb950" />
            <MiniStat label="Suspended" value={health.accounts?.suspended || 0} color={health.accounts?.suspended > 0 ? "#f85149" : "#8b949e"} />
          </div>
          <div className="w-full h-2 rounded-full bg-[#30363d] overflow-hidden">
            {health.accounts?.total > 0 && (
              <div className="h-full rounded-full bg-[#3fb950]" style={{ width: `${(health.accounts.active / health.accounts.total) * 100}%` }} />
            )}
          </div>
          <div className="text-xs text-[#8b949e]">{health.accounts?.total > 0 ? Math.round((health.accounts.active / health.accounts.total) * 100) : 0}% active</div>
        </div>

        <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#e6edf3] flex items-center gap-2"><Radio className="w-4 h-4 text-[#f97316]" />Monitoring</h3>
          <div className="grid grid-cols-3 gap-3">
            <MiniStat label="Lists" value={health.lists || 0} />
            <MiniStat label="Monitored" value={health.monitoredAccounts || 0} color="#22d3ee" />
            <MiniStat label="Tweets Stored" value={(health.tweetsStored || 0).toLocaleString()} />
          </div>
        </div>
      </div>
    </div>
  )
}

function StatCard({ icon: Icon, label, value, color }) {
  return (
    <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-4">
      <div className="flex items-center gap-2 mb-2">
        <Icon className="w-4 h-4 text-[#8b949e]" />
        <span className="text-xs text-[#8b949e]">{label}</span>
      </div>
      <div className="text-lg font-bold" style={{ color: color || "#e6edf3" }}>{typeof value === "string" ? value : value.toLocaleString()}</div>
    </div>
  )
}

function MiniStat({ label, value, color }) {
  return (
    <div>
      <div className="text-xs text-[#8b949e]">{label}</div>
      <div className="text-lg font-bold" style={{ color: color || "#e6edf3" }}>{typeof value === "string" ? value : value.toLocaleString()}</div>
    </div>
  )
}

function formatUptime(seconds) {
  const d = Math.floor(seconds / 86400)
  const h = Math.floor((seconds % 86400) / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  if (d > 0) return `${d}d ${h}h`
  if (h > 0) return `${h}h ${m}m`
  return `${m}m`
}
