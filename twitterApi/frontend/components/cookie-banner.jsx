"use client"

import { useState, useEffect } from "react"
import Link from "next/link"

export function CookieBanner() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const consent = localStorage.getItem("cookie_consent")
    if (!consent) setVisible(true)
  }, [])

  const accept = (level) => {
    localStorage.setItem("cookie_consent", level)
    setVisible(false)
  }

  if (!visible) return null

  return (
    <div className="fixed bottom-0 inset-x-0 z-[100] p-4 pointer-events-none">
      <div className="max-w-2xl mx-auto pointer-events-auto rounded-xl border border-[#30363d] bg-[#161b22]/95 backdrop-blur-lg shadow-2xl shadow-black/40 p-4 sm:p-5">
        <p className="text-sm text-[#c9d1d9] leading-relaxed">
          We use cookies to improve your experience and for authentication.{" "}
          <Link href="/cookies" className="text-[#22d3ee] hover:underline">
            Cookie Policy
          </Link>
        </p>
        <div className="flex flex-wrap gap-3 mt-4">
          <button
            onClick={() => accept("all")}
            className="px-4 py-2 text-sm font-semibold bg-[#22d3ee] text-[#0d1117] rounded-lg hover:bg-[#06b6d4] transition-colors"
          >
            Accept All
          </button>
          <button
            onClick={() => accept("essential")}
            className="px-4 py-2 text-sm font-medium border border-[#30363d] text-[#8b949e] rounded-lg hover:text-[#e6edf3] hover:bg-[#21262d] transition-colors"
          >
            Essential Only
          </button>
        </div>
      </div>
    </div>
  )
}
