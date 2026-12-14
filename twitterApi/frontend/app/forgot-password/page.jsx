"use client"

import { useState } from "react"
import Link from "next/link"
import { Mail, AlertCircle, Loader2, CheckCircle2 } from "lucide-react"
import { SentinelCTLogo } from "@/components/sentinel-logo"

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError("")
    setLoading(true)
    try {
      const res = await fetch("/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      })
      const body = await res.json()
      if (body.status === "success") {
        setSent(true)
      } else {
        setError(body.error?.message || "Something went wrong")
      }
    } catch {
      setError("Network error. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0d1117] px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link href="/"><SentinelCTLogo className="h-10 mx-auto" /></Link>
          <p className="text-[#8b949e] mt-2 text-sm">Reset your password</p>
        </div>

        <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-6">
          {sent ? (
            <div className="flex flex-col items-center py-4 space-y-4">
              <div className="w-14 h-14 rounded-full bg-[#3fb950]/10 flex items-center justify-center">
                <CheckCircle2 className="w-7 h-7 text-[#3fb950]" />
              </div>
              <div className="text-center">
                <div className="text-lg font-semibold text-[#e6edf3]">Check your email</div>
                <div className="text-sm text-[#8b949e] mt-2">
                  If an account exists for <strong className="text-[#e6edf3]">{email}</strong>,
                  we&apos;ve sent a password reset link. The link expires in 1 hour.
                </div>
              </div>
              <Link
                href="/login"
                className="text-sm text-[#22d3ee] hover:underline mt-2"
              >
                Back to login
              </Link>
            </div>
          ) : (
            <>
              {error && (
                <div className="flex items-center gap-2 p-3 mb-4 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  {error}
                </div>
              )}

              <p className="text-sm text-[#8b949e] mb-4">
                Enter your email address and we&apos;ll send you a link to reset your password.
              </p>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-[#e6edf3] mb-1.5 block">Email</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8b949e]" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm focus:outline-none focus:border-[#22d3ee] focus:ring-1 focus:ring-[#22d3ee] transition-colors"
                      placeholder="you@example.com"
                      required
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 bg-[#22d3ee] text-[#0d1117] font-semibold rounded-lg hover:bg-[#06b6d4] transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  Send Reset Link
                </button>
              </form>

              <p className="text-center text-sm text-[#8b949e] mt-4">
                <Link href="/login" className="text-[#22d3ee] hover:underline">Back to login</Link>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
