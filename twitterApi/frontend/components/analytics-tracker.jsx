"use client"

import { useEffect, useRef } from "react"
import { usePathname, useSearchParams } from "next/navigation"

export function AnalyticsTracker() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const lastPath = useRef("")

  useEffect(() => {
    // Skip admin panel pages
    if (pathname.startsWith("/admin-panel")) return

    // Deduplicate same-path navigations
    const fullPath = pathname + (searchParams.toString() ? "?" + searchParams.toString() : "")
    if (fullPath === lastPath.current) return
    lastPath.current = fullPath

    // Generate a session ID per tab (persists across navigations within same tab)
    if (!window.__analyticsSessionId) {
      window.__analyticsSessionId = crypto.randomUUID?.() ||
        Math.random().toString(36).substring(2) + Date.now().toString(36)
    }

    // Extract UTM params
    const utmParams = {}
    for (const key of ["utm_source", "utm_medium", "utm_campaign"]) {
      const val = searchParams.get(key)
      if (val) utmParams[key] = val
    }

    const payload = JSON.stringify({
      path: pathname,
      referrer: document.referrer || "",
      sessionId: window.__analyticsSessionId,
      utmParams: Object.keys(utmParams).length > 0 ? utmParams : undefined,
    })

    // Use sendBeacon for reliability (survives page unload)
    if (navigator.sendBeacon) {
      const blob = new Blob([payload], { type: "application/json" })
      navigator.sendBeacon("/api/track", blob)
    } else {
      fetch("/api/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        keepalive: true,
      }).catch(() => {})
    }
  }, [pathname, searchParams])

  return null
}
