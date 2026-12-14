"use client"

import { useState, useCallback } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"
import { Mail, Lock, AlertCircle, Loader2 } from "lucide-react"
import { GoogleReCaptchaProvider, useGoogleReCaptcha } from "react-google-recaptcha-v3"
import { useAuth } from "@/lib/auth"
import { SentinelCTLogo } from "@/components/sentinel-logo"

const RECAPTCHA_SITE_KEY = "6LfLp6IsAAAAAJu_NfQILNnign7v8Hi3gHrG49rA"

// Only allow redirects to same-origin paths to prevent open-redirect abuse
function safeNext(next) {
  if (!next || typeof next !== "string") return null
  if (!next.startsWith("/") || next.startsWith("//")) return null
  return next
}

function LoginForm() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const { login } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const { executeRecaptcha } = useGoogleReCaptcha()

  const handleSubmit = useCallback(async (e) => {
    e.preventDefault()
    setError("")

    if (!executeRecaptcha) {
      setError("reCAPTCHA not ready. Please wait a moment and try again.")
      return
    }

    setLoading(true)
    try {
      const captchaToken = await executeRecaptcha("login")
      await login(email, password, captchaToken)
      const next = safeNext(searchParams.get("next"))
      router.push(next || "/dashboard")
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [email, password, executeRecaptcha, login, router, searchParams])

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0d1117] px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link href="/"><SentinelCTLogo className="h-10 mx-auto" /></Link>
          <p className="text-[#8b949e] mt-2 text-sm">Sign in to your account</p>
        </div>

        <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-6">
          {error && (
            <div className="flex items-center gap-2 p-3 mb-4 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              {error}
            </div>
          )}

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

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-sm font-medium text-[#e6edf3]">Password</label>
                <Link href="/forgot-password" className="text-xs text-[#22d3ee] hover:underline">Forgot password?</Link>
              </div>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8b949e]" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm focus:outline-none focus:border-[#22d3ee] focus:ring-1 focus:ring-[#22d3ee] transition-colors"
                  placeholder="Enter your password"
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
              Sign In
            </button>
          </form>

          <p className="text-center text-sm text-[#8b949e] mt-4">
            Don&apos;t have an account?{" "}
            <Link href="/register" className="text-[#22d3ee] hover:underline">Register</Link>
          </p>
        </div>
      </div>
    </div>
  )
}

export default function LoginPage() {
  return (
    <GoogleReCaptchaProvider reCaptchaKey={RECAPTCHA_SITE_KEY}>
      <LoginForm />
    </GoogleReCaptchaProvider>
  )
}
