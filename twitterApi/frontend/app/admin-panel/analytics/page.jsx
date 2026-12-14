"use client"

import { useState, useEffect, useCallback } from "react"
import { admin } from "@/lib/admin"
import { BarChart3, Eye, Users, Monitor, ArrowDownRight, RefreshCw } from "lucide-react"

const RANGES = [
  { label: "7d", value: 7 },
  { label: "30d", value: 30 },
  { label: "90d", value: 90 },
]

function StatCard({ icon: Icon, label, value, color }) {
  return (
    <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-5">
      <div className="flex items-center gap-3 mb-3">
        <div className={`p-2 rounded-lg ${color}`}>
          <Icon className="w-4 h-4" />
        </div>
        <span className="text-sm text-[#8b949e]">{label}</span>
      </div>
      <div className="text-2xl font-bold text-[#e6edf3]">
        {typeof value === "number" ? value.toLocaleString() : value}
      </div>
    </div>
  )
}

function LineChart({ data, dataKey, height = 200 }) {
  if (!data || data.length === 0) return <div className="text-sm text-[#8b949e]">No data</div>

  const values = data.map(d => d[dataKey] || 0)
  const max = Math.max(...values, 1)
  const padding = { top: 20, right: 10, bottom: 30, left: 45 }
  const w = 700
  const h = height
  const chartW = w - padding.left - padding.right
  const chartH = h - padding.top - padding.bottom

  const points = values.map((v, i) => ({
    x: padding.left + (i / Math.max(values.length - 1, 1)) * chartW,
    y: padding.top + chartH - (v / max) * chartH,
    value: v,
    label: data[i].date,
  }))

  const pathD = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ")
  const areaD = pathD + ` L ${points[points.length - 1].x} ${padding.top + chartH} L ${points[0].x} ${padding.top + chartH} Z`

  // Y-axis ticks
  const yTicks = [0, Math.round(max * 0.25), Math.round(max * 0.5), Math.round(max * 0.75), max]

  // X-axis labels (show ~5-7 evenly spaced)
  const step = Math.max(1, Math.floor(data.length / 6))
  const xLabels = data.filter((_, i) => i % step === 0 || i === data.length - 1)

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full" preserveAspectRatio="xMidYMid meet">
      {/* Grid lines */}
      {yTicks.map((tick, i) => {
        const y = padding.top + chartH - (tick / max) * chartH
        return (
          <g key={i}>
            <line x1={padding.left} y1={y} x2={w - padding.right} y2={y} stroke="#30363d" strokeWidth="0.5" />
            <text x={padding.left - 8} y={y + 4} textAnchor="end" fill="#8b949e" fontSize="10">{tick}</text>
          </g>
        )
      })}
      {/* Area fill */}
      <path d={areaD} fill="url(#areaGrad)" opacity="0.3" />
      {/* Line */}
      <path d={pathD} fill="none" stroke="#f97316" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      {/* Dots */}
      {points.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r="3" fill="#f97316" stroke="#161b22" strokeWidth="1.5">
          <title>{`${p.label}: ${p.value}`}</title>
        </circle>
      ))}
      {/* X-axis labels */}
      {xLabels.map((d, i) => {
        const idx = data.indexOf(d)
        const x = padding.left + (idx / Math.max(data.length - 1, 1)) * chartW
        return (
          <text key={i} x={x} y={h - 5} textAnchor="middle" fill="#8b949e" fontSize="10">{d.date}</text>
        )
      })}
      <defs>
        <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f97316" />
          <stop offset="100%" stopColor="#f97316" stopOpacity="0" />
        </linearGradient>
      </defs>
    </svg>
  )
}

function BarList({ items, labelKey, valueKey, color = "bg-[#f97316]" }) {
  if (!items || items.length === 0) return <div className="text-sm text-[#8b949e]">No data</div>
  const max = Math.max(...items.map(i => i[valueKey] || 0), 1)
  const total = items.reduce((s, i) => s + (i[valueKey] || 0), 0)

  return (
    <div className="space-y-2.5">
      {items.map((item, i) => {
        const pct = total > 0 ? ((item[valueKey] / total) * 100).toFixed(1) : 0
        return (
          <div key={i}>
            <div className="flex justify-between text-sm mb-1">
              <span className="text-[#e6edf3] truncate mr-2">{item[labelKey] || "(unknown)"}</span>
              <span className="text-[#8b949e] whitespace-nowrap">{(item[valueKey] || 0).toLocaleString()} ({pct}%)</span>
            </div>
            <div className="h-2 rounded-full bg-[#21262d] overflow-hidden">
              <div
                className={`h-full rounded-full ${color} transition-all duration-500`}
                style={{ width: `${(item[valueKey] / max) * 100}%` }}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}

export default function AnalyticsPage() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [range, setRange] = useState(30)
  const [autoRefresh, setAutoRefresh] = useState(false)

  const fetchData = useCallback(async () => {
    try {
      const result = await admin.analytics({ range })
      setData(result)
      setError("")
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [range])

  useEffect(() => {
    setLoading(true)
    fetchData()
  }, [fetchData])

  useEffect(() => {
    if (!autoRefresh) return
    const interval = setInterval(fetchData, 30000)
    return () => clearInterval(interval)
  }, [autoRefresh, fetchData])

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-6 h-6 border-2 border-[#f97316] border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (error && !data) {
    return (
      <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-6 text-red-400 text-sm">
        Failed to load analytics: {error}
      </div>
    )
  }

  const { totals, dailyVisitors, topPages, trafficSources, devices, browsers, operatingSystems } = data || {}

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <BarChart3 className="w-6 h-6 text-[#f97316]" />
          <h1 className="text-xl font-bold text-[#e6edf3]">Analytics</h1>
        </div>
        <div className="flex items-center gap-3">
          {/* Date range */}
          <div className="flex rounded-lg border border-[#30363d] overflow-hidden">
            {RANGES.map(r => (
              <button
                key={r.value}
                onClick={() => setRange(r.value)}
                className={`px-3 py-1.5 text-xs font-medium transition-colors ${
                  range === r.value
                    ? "bg-[#f97316] text-white"
                    : "bg-[#161b22] text-[#8b949e] hover:text-[#e6edf3]"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
          {/* Auto-refresh toggle */}
          <button
            onClick={() => setAutoRefresh(!autoRefresh)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
              autoRefresh
                ? "border-[#f97316]/50 bg-[#f97316]/10 text-[#f97316]"
                : "border-[#30363d] bg-[#161b22] text-[#8b949e] hover:text-[#e6edf3]"
            }`}
          >
            <RefreshCw className={`w-3 h-3 ${autoRefresh ? "animate-spin" : ""}`} />
            Auto
          </button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard icon={Eye} label="Page Views" value={totals?.pageViews || 0} color="bg-blue-500/10 text-blue-400" />
        <StatCard icon={Users} label="Unique Visitors" value={totals?.uniqueVisitors || 0} color="bg-green-500/10 text-green-400" />
        <StatCard icon={Monitor} label="Sessions" value={totals?.sessions || 0} color="bg-purple-500/10 text-purple-400" />
        <StatCard icon={ArrowDownRight} label="Bounce Rate" value={totals?.bounceRate != null ? totals.bounceRate + "%" : "—"} color="bg-amber-500/10 text-amber-400" />
      </div>

      {/* Visitors chart */}
      <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-5 mb-6">
        <h2 className="text-sm font-semibold text-[#e6edf3] mb-4">Daily Visitors</h2>
        <LineChart data={dailyVisitors} dataKey="visitors" height={220} />
      </div>

      {/* Breakdown grids */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-5">
          <h2 className="text-sm font-semibold text-[#e6edf3] mb-4">Top Pages</h2>
          <BarList items={topPages} labelKey="path" valueKey="views" />
        </div>
        <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-5">
          <h2 className="text-sm font-semibold text-[#e6edf3] mb-4">Traffic Sources</h2>
          <BarList items={trafficSources} labelKey="source" valueKey="count" color="bg-cyan-500" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-5">
          <h2 className="text-sm font-semibold text-[#e6edf3] mb-4">Devices</h2>
          <BarList items={devices} labelKey="device" valueKey="count" color="bg-emerald-500" />
        </div>
        <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-5">
          <h2 className="text-sm font-semibold text-[#e6edf3] mb-4">Browsers</h2>
          <BarList items={browsers} labelKey="browser" valueKey="count" color="bg-violet-500" />
        </div>
        <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-5">
          <h2 className="text-sm font-semibold text-[#e6edf3] mb-4">Operating Systems</h2>
          <BarList items={operatingSystems} labelKey="os" valueKey="count" color="bg-rose-500" />
        </div>
      </div>
    </div>
  )
}
