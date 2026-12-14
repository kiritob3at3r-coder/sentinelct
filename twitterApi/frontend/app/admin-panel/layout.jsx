"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useAuth } from "@/lib/auth"
import { admin } from "@/lib/admin"
import { useState, useEffect, useCallback } from "react"
import { SentinelCTLogo } from "@/components/sentinel-logo"
import {
  LayoutDashboard, Users, Key, MessageSquare, Tag, CreditCard, Coins, FileText,
  Activity, Globe, Radio, ScrollText, ArrowLeft, LogOut, Menu, X, Shield, Wallet, Search, BarChart3, Send
} from "lucide-react"

const navItems = [
  { name: "Overview", href: "/admin-panel", icon: LayoutDashboard },
  { name: "Users", href: "/admin-panel/users", icon: Users },
  { name: "API Keys", href: "/admin-panel/keys", icon: Key },
  { name: "Tickets", href: "/admin-panel/tickets", icon: MessageSquare },
  { name: "Promo Codes", href: "/admin-panel/promos", icon: Tag },
  { name: "Credit Packs", href: "/admin-panel/packs", icon: Coins },
  { name: "Payments", href: "/admin-panel/payments", icon: CreditCard },
  { name: "Wallets", href: "/admin-panel/wallets", icon: Wallet },
  { name: "Articles", href: "/admin-panel/articles", icon: FileText },
  { name: "SEO", href: "/admin-panel/seo", icon: Search },
  { name: "Telegram Bot", href: "/admin-panel/telegram", icon: Send },
  { name: "Analytics", href: "/admin-panel/analytics", icon: BarChart3 },
  { name: "System Health", href: "/admin-panel/health", icon: Activity },
  { name: "Accounts", href: "/admin-panel/accounts", icon: Globe },
  { name: "Monitored", href: "/admin-panel/monitored", icon: Radio },
  { name: "Logs", href: "/admin-panel/logs", icon: ScrollText },
]

export default function AdminLayout({ children }) {
  const { user, loading } = useAuth()
  const { logout } = useAuth()
  const pathname = usePathname()
  const router = useRouter()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [adminKeySet, setAdminKeySet] = useState(false)
  const [unreadTickets, setUnreadTickets] = useState(0)

  const fetchUnreadTickets = useCallback(() => {
    admin.ticketUnreadCount()
      .then(d => setUnreadTickets(d?.count || 0))
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (!loading && user?.isAdmin && adminKeySet) {
      fetchUnreadTickets()
      const interval = setInterval(fetchUnreadTickets, 30000)
      return () => clearInterval(interval)
    }
  }, [loading, user, adminKeySet, fetchUnreadTickets])

  useEffect(() => {
    if (!loading && !user) {
      router.push("/login")
      return
    }
    if (!loading && user && !user.isAdmin) {
      router.push("/dashboard")
      return
    }
    // Check if admin API key is stored for legacy routes
    const ak = localStorage.getItem("adminKey")
    if (ak) setAdminKeySet(true)
  }, [user, loading, router])

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0d1117] flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-[#f97316] border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (!user || !user.isAdmin) return null

  // Prompt for admin API key if not set (needed for legacy X-API-Key routes)
  if (!adminKeySet) {
    return (
      <div className="min-h-screen bg-[#0d1117] flex items-center justify-center px-4">
        <div className="w-full max-w-md">
          <div className="text-center mb-6">
            <SentinelCTLogo className="h-8 mx-auto" />
            <div className="flex items-center justify-center gap-2 mt-3">
              <Shield className="w-4 h-4 text-[#f97316]" />
              <span className="text-sm font-semibold text-[#f97316]">Admin Panel</span>
            </div>
          </div>
          <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-6">
            <p className="text-sm text-[#8b949e] mb-4">Enter the admin API key to access backend management routes.</p>
            <form onSubmit={(e) => {
              e.preventDefault()
              const key = e.target.key.value.trim()
              if (key) {
                localStorage.setItem("adminKey", key)
                setAdminKeySet(true)
              }
            }}>
              <input name="key" type="password" placeholder="sk_admin_..."
                className="w-full px-4 py-2.5 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm focus:outline-none focus:border-[#f97316] mb-4" />
              <button type="submit" className="w-full py-2.5 bg-[#f97316] text-white font-semibold rounded-lg hover:bg-[#ea580c] transition-colors">
                Continue
              </button>
            </form>
          </div>
        </div>
      </div>
    )
  }

  const Sidebar = ({ mobile = false }) => (
    <div className={`flex flex-col h-full bg-[#0d1117] ${mobile ? "" : "border-r border-[#30363d]"}`}>
      <div className="p-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Link href="/admin-panel"><SentinelCTLogo className="h-7" /></Link>
          <span className="px-1.5 py-0.5 text-[10px] font-bold bg-[#f97316]/15 text-[#f97316] rounded border border-[#f97316]/25">ADMIN</span>
        </div>
        {mobile && <button onClick={() => setMobileOpen(false)}><X className="w-5 h-5 text-[#8b949e]" /></button>}
      </div>

      <nav className="flex-1 px-3 py-2 space-y-0.5 overflow-y-auto">
        {navItems.map((item) => {
          const active = pathname === item.href || (item.href !== "/admin-panel" && pathname.startsWith(item.href))
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                active
                  ? "bg-[#f97316]/10 text-[#f97316]"
                  : "text-[#8b949e] hover:text-[#e6edf3] hover:bg-[#161b22]"
              }`}
            >
              <item.icon className="w-4 h-4" />
              {item.name}
              {item.name === "Tickets" && unreadTickets > 0 && (
                <span className="ml-auto px-1.5 py-0.5 text-[10px] font-bold bg-red-500 text-white rounded-full min-w-[18px] text-center">
                  {unreadTickets}
                </span>
              )}
            </Link>
          )
        })}
      </nav>

      <div className="p-3 border-t border-[#30363d] space-y-1">
        <Link href="/dashboard" className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-[#8b949e] hover:text-[#e6edf3] hover:bg-[#161b22] transition-colors">
          <ArrowLeft className="w-4 h-4" />
          Back to Dashboard
        </Link>
        <div className="px-3 py-1 text-xs text-[#8b949e] truncate">{user.email}</div>
        <button
          onClick={() => { logout(); window.location.href = "/" }}
          className="flex items-center gap-3 w-full px-3 py-2 rounded-lg text-sm font-medium text-[#8b949e] hover:text-red-400 hover:bg-[#161b22] transition-colors"
        >
          <LogOut className="w-4 h-4" />
          Logout
        </button>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-[#0d1117]">
      <aside className="hidden md:fixed md:inset-y-0 md:flex md:w-60 md:flex-col">
        <Sidebar />
      </aside>

      <div className="md:hidden sticky top-0 z-40 flex items-center gap-3 px-4 h-14 border-b border-[#30363d] bg-[#0d1117]/80 backdrop-blur-xl">
        <button onClick={() => setMobileOpen(true)}>
          <Menu className="w-5 h-5 text-[#8b949e]" />
        </button>
        <SentinelCTLogo className="h-6" />
        <span className="px-1.5 py-0.5 text-[10px] font-bold bg-[#f97316]/15 text-[#f97316] rounded border border-[#f97316]/25">ADMIN</span>
      </div>

      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-50">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <div className="relative w-60 h-full"><Sidebar mobile /></div>
        </div>
      )}

      <main className="md:pl-60">
        <div className="p-4 sm:p-6 lg:p-8 max-w-7xl">
          {children}
        </div>
      </main>
    </div>
  )
}
