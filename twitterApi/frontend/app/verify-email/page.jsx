"use client"

import { useState, useEffect, Suspense } from "react"
import { useSearchParams } from "next/navigation"
import Link from "next/link"
import { CheckCircle, XCircle, Loader2 } from "lucide-react"
import { SentinelCTLogo } from "@/components/sentinel-logo"

function VerifyEmailContent() {
  const searchParams = useSearchParams()
  const token = searchParams.get("token")
  const [status, setStatus] = useState("loading") // loading | success | error
  const [message, setMessage] = useState("")

  useEffect(() => {
    if (!token) {
      setStatus("error")
      setMessage("No verification token provided.")
      return
    }

    fetch(`/auth/verify?token=${encodeURIComponent(token)}`)
      .then((r) => r.json())
      .then((body) => {
        if (body.status === "success") {
          setStatus("success")
          setMessage("Your email has been verified successfully.")
        } else {
          setStatus("error")
          setMessage(body.error?.message || "Verification failed. The link may have expired.")
        }
      })
      .catch(() => {
        setStatus("error")
        setMessage("Something went wrong. Please try again.")
      })
  }, [token])

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0d1117] px-4">
      <div className="w-full max-w-md text-center">
        <Link href="/" className="inline-block mb-8"><SentinelCTLogo className="h-10 mx-auto" /></Link>

        <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-8">
          {status === "loading" && (
            <>
              <Loader2 className="w-12 h-12 text-[#22d3ee] animate-spin mx-auto mb-4" />
              <h1 className="text-xl font-semibold text-white mb-2">Verifying your email...</h1>
              <p className="text-sm text-[#8b949e]">Please wait a moment.</p>
            </>
          )}

          {status === "success" && (
            <>
              <CheckCircle className="w-12 h-12 text-green-400 mx-auto mb-4" />
              <h1 className="text-xl font-semibold text-white mb-2">Email Verified</h1>
              <p className="text-sm text-[#8b949e] mb-6">{message}</p>
              <Link
                href="/dashboard"
                className="inline-block px-6 py-2.5 bg-[#22d3ee] text-[#0d1117] font-semibold rounded-lg hover:bg-[#06b6d4] transition-colors"
              >
                Go to Dashboard
              </Link>
            </>
          )}

          {status === "error" && (
            <>
              <XCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
              <h1 className="text-xl font-semibold text-white mb-2">Verification Failed</h1>
              <p className="text-sm text-[#8b949e] mb-6">{message}</p>
              <Link
                href="/login"
                className="inline-block px-6 py-2.5 bg-[#22d3ee] text-[#0d1117] font-semibold rounded-lg hover:bg-[#06b6d4] transition-colors"
              >
                Go to Login
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#0d1117]">
          <Loader2 className="w-8 h-8 text-[#22d3ee] animate-spin" />
        </div>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  )
}
