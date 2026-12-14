"use client"

import { useState, useEffect, useCallback, useMemo } from "react"
import { admin } from "@/lib/admin"
import { Search, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Plus, Trash2, X, ArrowUp, ArrowDown, ArrowUpDown } from "lucide-react"

function StatusBadge({ status }) {
  const c = {
    active: "text-green-400 bg-green-500/10 border-green-500/20",
    suspended: "text-red-400 bg-red-500/10 border-red-500/20",
    rate_limited: "text-yellow-400 bg-yellow-500/10 border-yellow-500/20",
    needs_login: "text-[#f97316] bg-[#f97316]/10 border-[#f97316]/20",
  }
  return <span className={`px-2 py-0.5 text-xs rounded-full border ${c[status] || c.active}`}>{status?.replace("_", " ")}</span>
}

function PoolBadge({ pool }) {
  const c = {
    polling: "text-[#22d3ee]",
    ondemand: "text-[#f97316]",
    utility: "text-[#a371f7]",
    reserve: "text-[#8b949e]",
  }
  return <span className={`text-xs font-medium capitalize ${c[pool] || "text-[#8b949e]"}`}>{pool}</span>
}

function fmtTs(ts) {
  if (!ts) return "Never"
  // Scraper stores as Unix seconds (e.g. 1775173002); JS Date expects ms
  const ms = ts < 1e12 ? ts * 1000 : ts
  return new Date(ms).toLocaleString()
}

export default function AdminAccounts() {
  const [accounts, setAccounts] = useState([])
  const [pagination, setPagination] = useState({ page: 1, limit: 50, total: 0, pages: 0 })
  const [pools, setPools] = useState({})
  const [statuses, setStatuses] = useState({})
  const [search, setSearch] = useState("")
  const [poolFilter, setPoolFilter] = useState("")
  const [statusFilter, setStatusFilter] = useState("")
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState(null)
  const [showAdd, setShowAdd] = useState(false)
  const [addForm, setAddForm] = useState({ username: "", pool: "ondemand", ct0: "", auth_token: "" })
  const [addLoading, setAddLoading] = useState(false)
  const [deleteLoading, setDeleteLoading] = useState(null)
  const [sortBy, setSortBy] = useState(null)
  const [sortDir, setSortDir] = useState("desc")

  const toggleSort = (col) => {
    if (sortBy === col) {
      setSortDir(d => d === "desc" ? "asc" : "desc")
    } else {
      setSortBy(col)
      setSortDir("desc")
    }
  }

  const sorted = useMemo(() => {
    if (!sortBy) return accounts
    return [...accounts].sort((a, b) => {
      let av = a[sortBy] ?? 0
      let bv = b[sortBy] ?? 0
      if (sortBy === "username") { av = av.toLowerCase(); bv = bv.toLowerCase() }
      if (av < bv) return sortDir === "asc" ? -1 : 1
      if (av > bv) return sortDir === "asc" ? 1 : -1
      return 0
    })
  }, [accounts, sortBy, sortDir])

  const load = useCallback(() => {
    const params = { page, limit: 50 }
    if (poolFilter) params.pool = poolFilter
    if (statusFilter) params.status = statusFilter
    if (search) params.search = search
    admin.accounts(params).then(data => {
      setAccounts(data.accounts || [])
      setPagination(data.pagination || { page: 1, limit: 50, total: 0, pages: 0 })
      setPools(data.pools || {})
      setStatuses(data.statuses || {})
    }).catch(() => {}).finally(() => setLoading(false))
  }, [page, poolFilter, statusFilter, search])

  useEffect(() => { setLoading(true); load() }, [load])
  useEffect(() => { setPage(1) }, [poolFilter, statusFilter, search])

  const goToPage = (p) => setPage(Math.max(1, Math.min(p, pagination.pages)))

  const handleAdd = async () => {
    if (!addForm.username.trim()) return
    setAddLoading(true)
    try {
      await admin.addAccount(addForm)
      setShowAdd(false)
      setAddForm({ username: "", pool: "ondemand", ct0: "", auth_token: "" })
      load()
    } catch {}
    setAddLoading(false)
  }

  const handleDelete = async (username) => {
    if (!confirm(`Delete account @${username}? This cannot be undone.`)) return
    setDeleteLoading(username)
    try {
      await admin.deleteAccount(username)
      if (selected?.username === username) setSelected(null)
      load()
    } catch {}
    setDeleteLoading(null)
  }

  if (loading && accounts.length === 0) return <div className="flex justify-center py-20"><div className="w-6 h-6 border-2 border-[#f97316] border-t-transparent rounded-full animate-spin" /></div>

  const poolKeys = Object.keys(pools)
  const statusKeys = Object.keys(statuses)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="text-2xl font-bold text-[#e6edf3]">Twitter Accounts</h1>
        <button onClick={() => setShowAdd(true)} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#f97316] text-white text-sm font-medium hover:bg-[#ea6c08] transition-colors">
          <Plus className="w-4 h-4" />Add Account
        </button>
      </div>

      {/* Pool summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {poolKeys.map(pool => (
          <div key={pool} className="rounded-lg border border-[#30363d] bg-[#161b22] p-3">
            <div className="text-xs text-[#8b949e] capitalize">{pool}</div>
            <div className="text-lg font-bold text-[#e6edf3]">{pools[pool]}</div>
          </div>
        ))}
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8b949e]" />
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by username..."
          className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm focus:outline-none focus:border-[#f97316]" />
      </div>

      {/* Filter row */}
      <div className="flex gap-2 flex-wrap items-center">
        <span className="text-xs text-[#8b949e] mr-1">Pool:</span>
        <button onClick={() => setPoolFilter("")}
          className={`px-3 py-1.5 text-xs rounded-lg border transition-colors ${!poolFilter ? "border-[#22d3ee] text-[#22d3ee] bg-[#22d3ee]/10" : "border-[#30363d] text-[#8b949e] hover:text-[#e6edf3]"}`}>
          All
        </button>
        {poolKeys.map(p => (
          <button key={p} onClick={() => setPoolFilter(p)}
            className={`px-3 py-1.5 text-xs rounded-lg border transition-colors capitalize ${poolFilter === p ? "border-[#22d3ee] text-[#22d3ee] bg-[#22d3ee]/10" : "border-[#30363d] text-[#8b949e] hover:text-[#e6edf3]"}`}>
            {p} ({pools[p]})
          </button>
        ))}

        <span className="w-px h-5 bg-[#30363d] mx-1" />

        <span className="text-xs text-[#8b949e] mr-1">Status:</span>
        <button onClick={() => setStatusFilter("")}
          className={`px-3 py-1.5 text-xs rounded-lg border transition-colors ${!statusFilter ? "border-[#f97316] text-[#f97316] bg-[#f97316]/10" : "border-[#30363d] text-[#8b949e] hover:text-[#e6edf3]"}`}>
          All
        </button>
        {statusKeys.map(s => (
          <button key={s} onClick={() => setStatusFilter(s)}
            className={`px-3 py-1.5 text-xs rounded-lg border transition-colors ${statusFilter === s ? "border-[#f97316] text-[#f97316] bg-[#f97316]/10" : "border-[#30363d] text-[#8b949e] hover:text-[#e6edf3]"}`}>
            {s?.replace("_", " ")} ({statuses[s]})
          </button>
        ))}
      </div>

      {/* Total count */}
      <div className="text-xs text-[#8b949e]">
        Showing <span className="text-[#e6edf3] font-medium">{accounts.length}</span> of <span className="text-[#e6edf3] font-medium">{pagination.total}</span> accounts
      </div>

      {/* Table + detail panel */}
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-xl border border-[#30363d] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-[#30363d] bg-[#161b22]">
                <SortTh label="Username" col="username" sortBy={sortBy} sortDir={sortDir} onSort={toggleSort} />
                <th className="text-left px-4 py-3 text-[#8b949e] font-medium">Pool</th>
                <th className="text-left px-4 py-3 text-[#8b949e] font-medium">Status</th>
                <SortTh label="Requests" col="totalRequests" sortBy={sortBy} sortDir={sortDir} onSort={toggleSort} align="right" className="hidden md:table-cell" />
                <SortTh label="Errors" col="errorCount" sortBy={sortBy} sortDir={sortDir} onSort={toggleSort} align="right" className="hidden md:table-cell" />
                <SortTh label="Last Used" col="lastUsedAt" sortBy={sortBy} sortDir={sortDir} onSort={toggleSort} className="hidden lg:table-cell" />
                <th className="w-10 px-2 py-3"></th>
              </tr></thead>
              <tbody>{sorted.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-12 text-center text-[#8b949e]">No accounts found</td></tr>
              ) : sorted.map(a => (
                <tr key={a._id} onClick={() => setSelected(a)} className={`border-b border-[#30363d]/50 hover:bg-[#161b22]/50 cursor-pointer ${selected?._id === a._id ? "bg-[#161b22]" : ""}`}>
                  <td className="px-4 py-3 font-mono text-xs text-[#e6edf3]">@{a.username}</td>
                  <td className="px-4 py-3"><PoolBadge pool={a.pool} /></td>
                  <td className="px-4 py-3"><StatusBadge status={a.status} /></td>
                  <td className="px-4 py-3 text-right text-[#8b949e] hidden md:table-cell">{(a.totalRequests || 0).toLocaleString()}</td>
                  <td className="px-4 py-3 text-right hidden md:table-cell" style={{ color: a.errorCount > 0 ? "#f85149" : "#8b949e" }}>{a.errorCount || 0}</td>
                  <td className="px-4 py-3 text-[#8b949e] text-xs hidden lg:table-cell">{fmtTs(a.lastUsedAt)}</td>
                  <td className="px-2 py-3">
                    <button onClick={e => { e.stopPropagation(); handleDelete(a.username) }} disabled={deleteLoading === a.username}
                      className="p-1.5 rounded-lg text-[#8b949e] hover:text-red-400 hover:bg-red-500/10 transition-colors disabled:opacity-50"
                      title="Delete account">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </div>

        {selected && (
          <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#e6edf3]">Account Detail</h3>
              <button onClick={() => setSelected(null)} className="text-[#8b949e] hover:text-[#e6edf3]"><X className="w-4 h-4" /></button>
            </div>
            <Info label="Username" value={`@${selected.username}`} />
            <Info label="Pool" value={selected.pool} />
            <Info label="Status" value={selected.status} />
            <Info label="Total Requests" value={(selected.totalRequests || 0).toLocaleString()} />
            <Info label="Errors" value={selected.errorCount || 0} color={selected.errorCount > 0 ? "#f85149" : undefined} />
            <Info label="Requests This Window" value={selected.requestsThisWindow || 0} />
            {selected.windowResetAt && <Info label="Window Reset" value={fmtTs(selected.windowResetAt)} />}
            {selected.lastError && <Info label="Last Error" value={selected.lastError} color="#f85149" />}
            <Info label="Lists Owned" value={selected.listsOwned?.length || 0} />
            {selected.listsOwned?.length > 0 && (
              <div className="text-xs text-[#8b949e] space-y-1">
                {selected.listsOwned.map((l, i) => <div key={i} className="font-mono text-[#22d3ee]">{l}</div>)}
              </div>
            )}
            <Info label="Created" value={fmtTs(selected.createdAt) || "—"} />
            <Info label="Last Used" value={fmtTs(selected.lastUsedAt)} />
            <button onClick={() => handleDelete(selected.username)} disabled={deleteLoading === selected.username}
              className="w-full mt-2 flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-red-500/30 text-red-400 text-sm hover:bg-red-500/10 transition-colors disabled:opacity-50">
              <Trash2 className="w-4 h-4" />Delete Account
            </button>
          </div>
        )}
      </div>

      {/* Pagination */}
      {pagination.pages > 1 && (
        <div className="flex items-center justify-between flex-wrap gap-2 text-sm">
          <span className="text-[#8b949e]">
            Page <span className="text-[#e6edf3] font-medium">{pagination.page}</span> of <span className="text-[#e6edf3] font-medium">{pagination.pages}</span>
          </span>
          <div className="flex items-center gap-1">
            <button onClick={() => goToPage(1)} disabled={page === 1} className="p-2 rounded-lg border border-[#30363d] text-[#8b949e] hover:text-[#e6edf3] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"><ChevronsLeft className="w-4 h-4" /></button>
            <button onClick={() => goToPage(page - 1)} disabled={page === 1} className="p-2 rounded-lg border border-[#30363d] text-[#8b949e] hover:text-[#e6edf3] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"><ChevronLeft className="w-4 h-4" /></button>
            <button onClick={() => goToPage(page + 1)} disabled={page >= pagination.pages} className="p-2 rounded-lg border border-[#30363d] text-[#8b949e] hover:text-[#e6edf3] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"><ChevronRight className="w-4 h-4" /></button>
            <button onClick={() => goToPage(pagination.pages)} disabled={page >= pagination.pages} className="p-2 rounded-lg border border-[#30363d] text-[#8b949e] hover:text-[#e6edf3] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"><ChevronsRight className="w-4 h-4" /></button>
          </div>
        </div>
      )}

      {/* Add account modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/60" onClick={() => setShowAdd(false)} />
          <div className="relative w-full max-w-md rounded-xl border border-[#30363d] bg-[#161b22] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-[#e6edf3]">Add Twitter Account</h3>
              <button onClick={() => setShowAdd(false)} className="text-[#8b949e] hover:text-[#e6edf3]"><X className="w-5 h-5" /></button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs text-[#8b949e] mb-1">Username *</label>
                <input value={addForm.username} onChange={e => setAddForm(f => ({ ...f, username: e.target.value }))} placeholder="elonmusk"
                  className="w-full px-3 py-2 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm focus:outline-none focus:border-[#f97316]" />
              </div>
              <div>
                <label className="block text-xs text-[#8b949e] mb-1">Pool</label>
                <select value={addForm.pool} onChange={e => setAddForm(f => ({ ...f, pool: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm focus:outline-none focus:border-[#f97316]">
                  <option value="ondemand">On-demand</option>
                  <option value="polling">Polling</option>
                  <option value="utility">Utility</option>
                  <option value="reserve">Reserve</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#8b949e] mb-1">ct0 Cookie <span className="text-[#484f58]">(optional)</span></label>
                <input value={addForm.ct0} onChange={e => setAddForm(f => ({ ...f, ct0: e.target.value }))} placeholder="Cookie value"
                  className="w-full px-3 py-2 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm focus:outline-none focus:border-[#f97316]" />
              </div>
              <div>
                <label className="block text-xs text-[#8b949e] mb-1">auth_token <span className="text-[#484f58]">(optional)</span></label>
                <input value={addForm.auth_token} onChange={e => setAddForm(f => ({ ...f, auth_token: e.target.value }))} placeholder="Auth token value"
                  className="w-full px-3 py-2 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm focus:outline-none focus:border-[#f97316]" />
              </div>
              <p className="text-[10px] text-[#484f58]">If cookies are provided, status will be set to &quot;active&quot;. Otherwise &quot;needs_login&quot;.</p>
            </div>

            <div className="flex gap-2 justify-end">
              <button onClick={() => setShowAdd(false)} className="px-4 py-2 rounded-lg border border-[#30363d] text-[#8b949e] text-sm hover:text-[#e6edf3] transition-colors">Cancel</button>
              <button onClick={handleAdd} disabled={addLoading || !addForm.username.trim()}
                className="px-4 py-2 rounded-lg bg-[#f97316] text-white text-sm font-medium hover:bg-[#ea6c08] transition-colors disabled:opacity-50">
                {addLoading ? "Adding..." : "Add Account"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function SortTh({ label, col, sortBy, sortDir, onSort, align = "left", className = "" }) {
  const active = sortBy === col
  const Icon = active ? (sortDir === "asc" ? ArrowUp : ArrowDown) : ArrowUpDown
  return (
    <th className={`px-4 py-3 font-medium select-none cursor-pointer group ${align === "right" ? "text-right" : "text-left"} ${className}`}
      onClick={() => onSort(col)}>
      <span className={`inline-flex items-center gap-1 ${active ? "text-[#f97316]" : "text-[#8b949e] group-hover:text-[#e6edf3]"}`}>
        {label}<Icon className="w-3 h-3" />
      </span>
    </th>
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
