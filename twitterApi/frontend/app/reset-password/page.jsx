"use client"

import { useState, Suspense } from "react"
import { useSearchParams } from "next/navigation"
import Link from "next/link"
import { Lock, AlertCircle, Loader2, CheckCircle2, Eye, EyeOff } from "lucide-react"
import { SentinelCTLogo } from "@/components/sentinel-logo"

function ResetForm() {
  const searchParams = useSearchParams()
  const token = searchParams.get("token")

  const [password, setPassword] = useState("")
  const [confirm, setConfirm] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)

  if (!token) {
    return (
      <div className="text-center py-4">
        <p className="text-sm text-[#f85149]">Invalid or missing reset token.</p>
        <Link href="/forgot-password" className="text-sm text-[#22d3ee] hover:underline mt-2 inline-block">
          Request a new reset link
        </Link>
      </div>
    )
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError("")

    if (password.length < 8) { setError("Password must be at least 8 characters"); return }
    if (password !== confirm) { setError("Passwords do not match"); return }

    setLoading(true)
    try {
      const res = await fetch("/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword: password }),
      })
      const body = await res.json()
      if (body.status === "success") {
        setDone(true)
      } else {
        setError(body.error?.message || "Failed to reset password")
      }
    } catch {
      setError("Network error. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  if (done) {
    return (
      <div className="flex flex-col items-center py-4 space-y-4">
        <div className="w-14 h-14 rounded-full bg-[#3fb950]/10 flex items-center justify-center">
          <CheckCircle2 className="w-7 h-7 text-[#3fb950]" />
        </div>
        <div className="text-center">
          <div className="text-lg font-semibold text-[#e6edf3]">Password Updated</div>
          <div className="text-sm text-[#8b949e] mt-2">
            Your password has been reset successfully.
          </div>
        </div>
        <Link
          href="/login"
          className="w-full py-2.5 bg-[#22d3ee] text-[#0d1117] font-semibold rounded-lg hover:bg-[#06b6d4] transition-colors text-center text-sm inline-block"
        >
          Sign In
        </Link>
      </div>
    )
  }

  const PasswordToggle = () => (
    <button
      type="button"
      onClick={() => setShowPassword(!showPassword)}
      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8b949e] hover:text-[#e6edf3] transition-colors"
    >
      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
    </button>
  )

  return (
    <>
      {error && (
        <div className="flex items-center gap-2 p-3 mb-4 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="text-sm font-medium text-[#e6edf3] mb-1.5 block">New Password</label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8b949e]" />
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full pl-10 pr-10 py-2.5 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm focus:outline-none focus:border-[#22d3ee] focus:ring-1 focus:ring-[#22d3ee] transition-colors"
              placeholder="Min. 8 characters"
              required
              minLength={8}
            />
            <PasswordToggle />
          </div>
          {password.length > 0 && password.length < 8 && (
            <p className="text-xs text-[#d29922] mt-1">Password must be at least 8 characters</p>
          )}
        </div>

        <div>
          <label className="text-sm font-medium text-[#e6edf3] mb-1.5 block">Confirm Password</label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8b949e]" />
            <input
              type={showPassword ? "text" : "password"}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="w-full pl-10 pr-10 py-2.5 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm focus:outline-none focus:border-[#22d3ee] focus:ring-1 focus:ring-[#22d3ee] transition-colors"
              placeholder="Repeat password"
              required
              minLength={8}
            />
            <PasswordToggle />
          </div>
          {confirm.length > 0 && password !== confirm && (
            <p className="text-xs text-red-400 mt-1">Passwords do not match</p>
          )}
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 bg-[#22d3ee] text-[#0d1117] font-semibold rounded-lg hover:bg-[#06b6d4] transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {loading && <Loader2 className="w-4 h-4 animate-spin" />}
          Reset Password
        </button>
      </form>
    </>
  )
}

export default function ResetPasswordPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0d1117] px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link href="/"><SentinelCTLogo className="h-10 mx-auto" /></Link>
          <p className="text-[#8b949e] mt-2 text-sm">Set a new password</p>
        </div>

        <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-6">
          <Suspense fallback={<div className="py-8 text-center"><Loader2 className="w-5 h-5 text-[#8b949e] animate-spin mx-auto" /></div>}>
            <ResetForm />
          </Suspense>
        </div>
      </div>
    </div>
  )
}
