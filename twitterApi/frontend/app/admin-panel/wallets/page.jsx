"use client"

import { useState, useEffect } from "react"
import { admin } from "@/lib/admin"
import { Wallet, TrendingUp, ArrowUpRight, RefreshCw, Copy, Check, DollarSign, BarChart3, PieChart as PieIcon } from "lucide-react"
import { AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell, ResponsiveContainer, CartesianGrid, XAxis, YAxis, Tooltip, Legend } from "recharts"

function formatUsd(n) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n || 0)
}

function formatNum(n, decimals = 4) {
  if (!n || n === 0) return "0"
  return Number(n).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: decimals })
}

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false)
  return (
    <button onClick={() => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000) }}
      className="text-[#8b949e] hover:text-[#e6edf3] transition-colors">
      {copied ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
    </button>
  )
}

const CHAIN_ICONS = {
  eth: { color: "#627EEA", label: "ETH" },
  base: { color: "#0052FF", label: "Base" },
  bsc: { color: "#F0B90B", label: "BSC" },
  avax: { color: "#E84142", label: "AVAX" },
  sol: { color: "#9945FF", label: "SOL" },
}

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg border border-[#30363d] bg-[#161b22] p-3 shadow-lg text-sm">
      <p className="text-[#8b949e] mb-1">{label}</p>
      {payload.map((p, i) => (
        <p key={i} className="text-[#e6edf3]">
          <span className="inline-block w-2 h-2 rounded-full mr-2" style={{ background: p.color }} />
          {p.name}: {formatUsd(p.value)}
        </p>
      ))}
    </div>
  )
}

export default function AdminWalletsPage() {
  const [balances, setBalances] = useState(null)
  const [stats, setStats] = useState(null)
  const [unswept, setUnswept] = useState([])
  const [loading, setLoading] = useState(true)
  const [sweeping, setSweeping] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  const load = async () => {
    try {
      const [b, s, u] = await Promise.all([
        admin.walletBalances(),
        admin.walletStats(),
        admin.walletUnswept(),
      ])
      setBalances(b)
      setStats(s)
      setUnswept(u || [])
    } catch {}
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const refresh = async () => {
    setRefreshing(true)
    await load()
    setRefreshing(false)
  }

  const handleSweep = async () => {
    setSweeping(true)
    try {
      await admin.walletSweep()
      await load()
    } catch {}
    setSweeping(false)
  }

  if (loading) return <div className="flex justify-center py-20"><div className="w-6 h-6 border-2 border-[#f97316] border-t-transparent rounded-full animate-spin" /></div>

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-[#e6edf3]">Wallets</h1>
        <button onClick={refresh} disabled={refreshing}
          className="flex items-center gap-2 px-3 py-1.5 text-xs rounded-lg border border-[#30363d] text-[#8b949e] hover:text-[#e6edf3] transition-colors">
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* ── Total Portfolio Value ── */}
      {balances && (
        <div className="rounded-xl border border-[#30363d] bg-gradient-to-r from-[#161b22] to-[#0d1117] p-6">
          <div className="text-sm text-[#8b949e] mb-1">Total Portfolio Value</div>
          <div className="text-4xl font-bold text-[#e6edf3]">{formatUsd(balances.totalUsd)}</div>
          <div className="flex gap-4 mt-3 text-xs text-[#8b949e]">
            <div className="flex items-center gap-1.5">
              <Wallet className="w-3.5 h-3.5" />
              EVM: <span className="text-[#e6edf3] font-mono">{balances.evmAddress?.substring(0, 8)}...{balances.evmAddress?.slice(-6)}</span>
              <CopyButton text={balances.evmAddress} />
            </div>
            <div className="flex items-center gap-1.5">
              <Wallet className="w-3.5 h-3.5" />
              SOL: <span className="text-[#e6edf3] font-mono">{balances.solAddress?.substring(0, 6)}...{balances.solAddress?.slice(-4)}</span>
              <CopyButton text={balances.solAddress} />
            </div>
          </div>
        </div>
      )}

      {/* ── Balance Cards ── */}
      {balances && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {balances.balances?.filter(b => b.balance > 0 || b.token === 'native').map((b, i) => {
            const ci = CHAIN_ICONS[b.chain] || { color: "#8b949e", label: b.chain }
            return (
              <div key={i} className="rounded-xl border border-[#30363d] bg-[#161b22] p-4">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold text-white" style={{ background: `${ci.color}20` }}>
                    <span style={{ color: ci.color }}>{b.symbol}</span>
                  </div>
                  <div className="text-xs text-[#8b949e]">{b.chainName}</div>
                </div>
                <div className="text-lg font-bold text-[#e6edf3]">{formatNum(b.balance, b.token === 'usdc' ? 2 : 4)}</div>
                <div className="text-xs text-[#8b949e]">{formatUsd(b.usdValue)}</div>
                {b.error && <div className="text-[10px] text-red-400 mt-1">Error fetching</div>}
              </div>
            )
          })}
        </div>
      )}

      {/* ── Revenue Summary Cards ── */}
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: "Today", data: stats.summary.today, icon: DollarSign },
            { label: "This Week", data: stats.summary.week, icon: TrendingUp },
            { label: "This Month", data: stats.summary.month, icon: BarChart3 },
            { label: "All Time", data: stats.summary.allTime, icon: ArrowUpRight },
          ].map(s => (
            <div key={s.label} className="rounded-xl border border-[#30363d] bg-[#161b22] p-4">
              <div className="flex items-center gap-2 mb-1">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-[#3fb950]/10">
                  <s.icon className="w-4 h-4 text-[#3fb950]" />
                </div>
                <span className="text-xs text-[#8b949e]">{s.label}</span>
              </div>
              <div className="text-xl font-bold text-[#3fb950]">{formatUsd(s.data.revenue)}</div>
              <div className="text-xs text-[#8b949e]">{s.data.count} payment{s.data.count !== 1 ? "s" : ""}</div>
            </div>
          ))}
        </div>
      )}

      {/* ── Extra Stats Row ── */}
      {stats && (
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-4">
            <div className="text-xs text-[#8b949e] mb-1">Avg Payment</div>
            <div className="text-lg font-bold text-[#e6edf3]">{formatUsd(stats.summary.avgPayment)}</div>
          </div>
          <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-4">
            <div className="text-xs text-[#8b949e] mb-1">Conversion Rate</div>
            <div className="text-lg font-bold text-[#e6edf3]">{(stats.summary.conversionRate || 0).toFixed(1)}%</div>
            <div className="text-xs text-[#8b949e]">{stats.summary.totalCreated} created</div>
          </div>
          <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-4">
            <div className="text-xs text-[#8b949e] mb-1">Total Payments</div>
            <div className="text-lg font-bold text-[#e6edf3]">{stats.summary.allTime.count}</div>
          </div>
        </div>
      )}

      {/* ── Charts ── */}
      {stats && (
        <div className="grid lg:grid-cols-2 gap-4">
          {/* Revenue Line Chart */}
          <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-5">
            <h3 className="text-sm font-semibold text-[#e6edf3] mb-4">Revenue (Last 30 Days)</h3>
            <div className="h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={stats.dailyRevenue?.map(d => ({ date: d._id.slice(5), revenue: d.revenue })) || []}
                  margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="revenueGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3fb950" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#3fb950" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#30363d" vertical={false} />
                  <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fill: "#8b949e", fontSize: 11 }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fill: "#8b949e", fontSize: 11 }} tickFormatter={v => `$${v}`} />
                  <Tooltip content={<CustomTooltip />} />
                  <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#3fb950" strokeWidth={2} fill="url(#revenueGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Revenue by Chain (Pie) */}
          <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-5">
            <h3 className="text-sm font-semibold text-[#e6edf3] mb-4">Revenue by Chain</h3>
            <div className="h-[250px]">
              {stats.byChain?.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={stats.byChain}
                      dataKey="revenue"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={90}
                      innerRadius={45}
                      paddingAngle={2}
                    >
                      {stats.byChain.map((entry, i) => (
                        <Cell key={i} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v) => formatUsd(v)} />
                    <Legend
                      formatter={(value) => <span className="text-xs text-[#8b949e]">{value}</span>}
                      iconType="circle"
                      iconSize={8}
                    />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-full text-sm text-[#8b949e]">No data yet</div>
              )}
            </div>
          </div>

          {/* Revenue by Pack (Bar) */}
          <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-5 lg:col-span-2">
            <h3 className="text-sm font-semibold text-[#e6edf3] mb-4">Revenue by Pack</h3>
            <div className="h-[250px]">
              {stats.byPack?.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.byPack.map(p => ({ name: `$${p.priceUsd || p._id}`, revenue: p.revenue, count: p.count }))}
                    margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#30363d" vertical={false} />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: "#8b949e", fontSize: 11 }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: "#8b949e", fontSize: 11 }} tickFormatter={v => `$${v}`} />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar dataKey="revenue" name="Revenue" fill="#f97316" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-full text-sm text-[#8b949e]">No data yet</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Unswept Balances ── */}
      <div className="rounded-xl border border-[#30363d] bg-[#161b22] overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#30363d]">
          <h3 className="text-sm font-semibold text-[#e6edf3]">Unswept Balances ({unswept.length})</h3>
          {unswept.length > 0 && (
            <button onClick={handleSweep} disabled={sweeping}
              className="flex items-center gap-2 px-3 py-1.5 text-xs rounded-lg bg-[#f97316] text-white font-semibold hover:bg-[#ea580c] transition-colors disabled:opacity-50">
              <RefreshCw className={`w-3.5 h-3.5 ${sweeping ? "animate-spin" : ""}`} />
              {sweeping ? "Sweeping..." : "Sweep All"}
            </button>
          )}
        </div>
        {unswept.length === 0 ? (
          <div className="py-8 text-center text-sm text-[#8b949e]">No unswept balances</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#30363d] bg-[#0d1117]">
                  <th className="text-left px-4 py-3 text-[#8b949e] font-medium">Address</th>
                  <th className="text-left px-4 py-3 text-[#8b949e] font-medium">Chain</th>
                  <th className="text-right px-4 py-3 text-[#8b949e] font-medium">Amount</th>
                  <th className="text-right px-4 py-3 text-[#8b949e] font-medium">USD</th>
                  <th className="text-left px-4 py-3 text-[#8b949e] font-medium hidden md:table-cell">User</th>
                  <th className="text-left px-4 py-3 text-[#8b949e] font-medium hidden lg:table-cell">Confirmed</th>
                </tr>
              </thead>
              <tbody>
                {unswept.map(u => (
                  <tr key={u._id} className="border-b border-[#30363d]/50 hover:bg-[#161b22]/50">
                    <td className="px-4 py-3 font-mono text-[#e6edf3] text-xs">{u.depositAddress?.substring(0, 10)}...{u.depositAddress?.slice(-6)}</td>
                    <td className="px-4 py-3 uppercase text-[#8b949e]">{u.chain}/{u.tokenSymbol}</td>
                    <td className="px-4 py-3 text-right text-[#e6edf3]">{u.receivedAmount} {u.tokenSymbol}</td>
                    <td className="px-4 py-3 text-right text-[#3fb950]">{formatUsd(u.priceUsd)}</td>
                    <td className="px-4 py-3 text-[#8b949e] hidden md:table-cell">{u.userEmail}</td>
                    <td className="px-4 py-3 text-[#8b949e] hidden lg:table-cell">{u.confirmedAt ? new Date(u.confirmedAt).toLocaleDateString() : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
