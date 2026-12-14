"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useRequireAuth, useAuth } from "@/lib/auth"
import { LayoutDashboard, Key, BarChart3, CreditCard, Settings, ExternalLink, LogOut, Menu, X, MessageSquare, Shield } from "lucide-react"
import { useState, useEffect, useCallback } from "react"
import { SentinelCTLogo } from "@/components/sentinel-logo"

const navItems = [
  { name: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { name: "API Key", href: "/dashboard/api-key", icon: Key },
  { name: "Usage", href: "/dashboard/usage", icon: BarChart3 },
  { name: "Billing", href: "/dashboard/billing", icon: CreditCard },
  { name: "Support", href: "/dashboard/support", icon: MessageSquare },
  { name: "Settings", href: "/dashboard/settings", icon: Settings },
]

export default function DashboardLayout({ children }) {
  const { user, loading } = useRequireAuth()
  const { logout } = useAuth()
  const pathname = usePathname()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [unreadTickets, setUnreadTickets] = useState(0)

  const fetchUnreadTickets = useCallback(() => {
    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null
    if (!token) return
    fetch("/auth/tickets/unread-count", {
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    })
      .then(r => r.json())
      .then(body => { if (body.status === "success") setUnreadTickets(body.data?.count || 0) })
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (!loading && user) {
      fetchUnreadTickets()
      const interval = setInterval(fetchUnreadTickets, 30000)
      return () => clearInterval(interval)
    }
  }, [loading, user, fetchUnreadTickets])

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0d1117] flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-[#22d3ee] border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (!user) return null

  const Sidebar = ({ mobile = false }) => (
    <div className={`flex flex-col h-full bg-[#0d1117] ${mobile ? "" : "border-r border-[#30363d]"}`}>
      <div className="p-4 flex items-center justify-between">
        <Link href="/"><SentinelCTLogo className="h-7" /></Link>
        {mobile && <button onClick={() => setMobileOpen(false)}><X className="w-5 h-5 text-[#8b949e]" /></button>}
      </div>

      <nav className="flex-1 px-3 py-2 space-y-1">
        {navItems.map((item) => {
          const active = pathname === item.href
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                active
                  ? "bg-[#22d3ee]/10 text-[#22d3ee]"
                  : "text-[#8b949e] hover:text-[#e6edf3] hover:bg-[#161b22]"
              }`}
            >
              <item.icon className="w-4 h-4" />
              {item.name}
              {item.name === "Support" && unreadTickets > 0 && (
                <span className="ml-auto px-1.5 py-0.5 text-[10px] font-bold bg-red-500 text-white rounded-full min-w-[18px] text-center">
                  {unreadTickets}
                </span>
              )}
            </Link>
          )
        })}

        <a
          href="/docs"
          target="_blank"
          className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-[#8b949e] hover:text-[#e6edf3] hover:bg-[#161b22] transition-colors"
        >
          <ExternalLink className="w-4 h-4" />
          Docs
        </a>

        {user.isAdmin && (
          <Link
            href="/admin-panel"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-[#f97316] hover:bg-[#f97316]/10 transition-colors"
          >
            <Shield className="w-4 h-4" />
            Admin Panel
          </Link>
        )}
      </nav>

      <div className="p-3 border-t border-[#30363d]">
        <div className="flex items-center gap-3 px-3 py-2 mb-1">
          <a href="https://x.com/sentinel_ct" target="_blank" rel="noopener noreferrer" className="text-[#8b949e] hover:text-[#e6edf3] transition-colors" title="Follow @sentinel_ct">
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
          </a>
          <a href="https://t.me/sentinelct" target="_blank" rel="noopener noreferrer" className="text-[#8b949e] hover:text-[#e6edf3] transition-colors" title="Join Community">
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor"><path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.479.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg>
          </a>
        </div>
        <div className="px-3 py-2">
          <div className="text-sm font-medium text-[#e6edf3] truncate">{user.name}</div>
          {user.createdAt && (
            <div className="text-[10px] text-[#8b949e] mt-0.5">Registered {new Date(user.createdAt).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })}</div>
          )}
        </div>
        <button
          onClick={() => { logout(); window.location.href = "/" }}
          className="flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm font-medium text-[#8b949e] hover:text-red-400 hover:bg-[#161b22] transition-colors"
        >
          <LogOut className="w-4 h-4" />
          Logout
        </button>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-[#0d1117]">
      {/* Desktop sidebar */}
      <aside className="hidden md:fixed md:inset-y-0 md:flex md:w-60 md:flex-col">
        <Sidebar />
      </aside>

      {/* Mobile header */}
      <div className="md:hidden sticky top-0 z-40 flex items-center gap-3 px-4 h-14 border-b border-[#30363d] bg-[#0d1117]/80 backdrop-blur-xl">
        <button onClick={() => setMobileOpen(true)}>
          <Menu className="w-5 h-5 text-[#8b949e]" />
        </button>
        <SentinelCTLogo className="h-7" />
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-50">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <div className="relative w-60 h-full">
            <Sidebar mobile />
          </div>
        </div>
      )}

      {/* Main content */}
      <main className="md:pl-60">
        <div className="p-4 sm:p-6 lg:p-8 max-w-6xl">
          {children}
        </div>
      </main>
    </div>
  )
}
