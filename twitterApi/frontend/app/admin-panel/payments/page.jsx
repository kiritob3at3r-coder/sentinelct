"use client"

import { useState, useEffect } from "react"
import { admin } from "@/lib/admin"
import { DollarSign } from "lucide-react"

function StatusBadge({ status }) {
  const c = {
    confirmed: "text-green-400 bg-green-500/10 border-green-500/20",
    swept: "text-green-400 bg-green-500/10 border-green-500/20",
    credited: "text-green-400 bg-green-500/10 border-green-500/20",
    pending: "text-yellow-400 bg-yellow-500/10 border-yellow-500/20",
    partial: "text-[#f97316] bg-[#f97316]/10 border-[#f97316]/20",
    expired: "text-[#8b949e] bg-[#8b949e]/10 border-[#30363d]",
  }
  return <span className={`px-2 py-0.5 text-xs rounded-full border ${c[status] || c.pending}`}>{status}</span>
}

export default function AdminPayments() {
  const [payments, setPayments] = useState([])
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState({})
  const [selected, setSelected] = useState(null)

  useEffect(() => {
    Promise.all([
      admin.payments(filter),
      admin.paymentStats()
    ]).then(([p, s]) => { setPayments(p); setStats(s) }).catch(() => {}).finally(() => setLoading(false))
  }, [filter])

  if (loading) return <div className="flex justify-center py-20"><div className="w-6 h-6 border-2 border-[#f97316] border-t-transparent rounded-full animate-spin" /></div>

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-[#e6edf3]">Payments</h1>

      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: "Today", value: stats.today },
            { label: "This Week", value: stats.week },
            { label: "This Month", value: stats.month },
            { label: "All Time", value: stats.total },
          ].map(s => (
            <div key={s.label} className="rounded-xl border border-[#30363d] bg-[#161b22] p-4">
              <div className="text-xs text-[#8b949e]">{s.label}</div>
              <div className="text-lg font-bold text-[#3fb950]">${(s.value?.revenue || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
              <div className="text-xs text-[#8b949e]">{s.value?.count || 0} payments</div>
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-2 flex-wrap">
        {[{ label: "All", val: {} }, { label: "Pending", val: { status: "pending" } }, { label: "Confirmed", val: { status: "confirmed" } }, { label: "Expired", val: { status: "expired" } }].map(f => (
          <button key={f.label} onClick={() => { setFilter(f.val); setLoading(true) }}
            className={`px-3 py-1.5 text-xs rounded-lg border transition-colors ${JSON.stringify(filter) === JSON.stringify(f.val) ? "border-[#f97316] text-[#f97316] bg-[#f97316]/10" : "border-[#30363d] text-[#8b949e] hover:text-[#e6edf3]"}`}>
            {f.label}
          </button>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-xl border border-[#30363d] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-[#30363d] bg-[#161b22]">
                <th className="text-left px-4 py-3 text-[#8b949e] font-medium">User</th>
                <th className="text-left px-4 py-3 text-[#8b949e] font-medium">Pack</th>
                <th className="text-left px-4 py-3 text-[#8b949e] font-medium hidden md:table-cell">Chain</th>
                <th className="text-right px-4 py-3 text-[#8b949e] font-medium">Credits</th>
                <th className="text-left px-4 py-3 text-[#8b949e] font-medium">Status</th>
                <th className="text-left px-4 py-3 text-[#8b949e] font-medium hidden lg:table-cell">Date</th>
              </tr></thead>
              <tbody>{payments.map(p => (
                <tr key={p._id} onClick={() => setSelected(p)} className={`border-b border-[#30363d]/50 hover:bg-[#161b22]/50 cursor-pointer ${selected?._id === p._id ? "bg-[#161b22]" : ""}`}>
                  <td className="px-4 py-3 text-[#c9d1d9]">{p.userEmail}</td>
                  <td className="px-4 py-3 text-[#e6edf3]">${p.priceUsd}</td>
                  <td className="px-4 py-3 text-[#8b949e] uppercase hidden md:table-cell">{p.chain}/{p.tokenSymbol}</td>
                  <td className="px-4 py-3 text-right text-[#22d3ee]">{(p.creditsGranted || 0).toLocaleString()}</td>
                  <td className="px-4 py-3"><StatusBadge status={p.status} /></td>
                  <td className="px-4 py-3 text-[#8b949e] hidden lg:table-cell">{new Date(p.createdAt).toLocaleDateString()}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </div>

        {selected && (
          <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#e6edf3]">Payment Detail</h3>
            <Info label="User" value={selected.userEmail} />
            <Info label="Pack" value={`$${selected.priceUsd}`} />
            <Info label="Chain" value={`${selected.chain?.toUpperCase()} / ${selected.tokenSymbol}`} />
            <Info label="Expected" value={`${selected.expectedAmount} ${selected.tokenSymbol}`} />
            <Info label="Received" value={`${selected.receivedAmount} ${selected.tokenSymbol}`} />
            <Info label="Credits" value={(selected.creditsGranted || 0).toLocaleString()} color="#22d3ee" />
            <Info label="Deposit Address" value={selected.depositAddress?.substring(0, 16) + "..."} />
            <Info label="Tx Hash" value={selected.txHash || "—"} />
            <Info label="Status" value={selected.status} />
            {selected.promoCode && <Info label="Promo" value={`${selected.promoCode} (${selected.discountPercent}% off)`} color="#f97316" />}
            <Info label="Created" value={new Date(selected.createdAt).toLocaleString()} />
            {selected.confirmedAt && <Info label="Confirmed" value={new Date(selected.confirmedAt).toLocaleString()} />}
          </div>
        )}
      </div>
    </div>
  )
}

function Info({ label, value, color }) {
  return (
    <div className="flex justify-between text-sm">
      <span className="text-[#8b949e]">{label}</span>
      <span className={color ? "" : "text-[#e6edf3] break-all text-right max-w-[60%]"} style={color ? { color } : {}}>{value}</span>
    </div>
  )
}
