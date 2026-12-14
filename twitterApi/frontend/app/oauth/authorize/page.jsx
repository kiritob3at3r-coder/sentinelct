"use client"

/**
 * OAuth 2.1 consent screen.
 *
 * Reads the standard OAuth params from the query string and presents
 * an "Approve / Cancel" UI to the user. On Approve, posts to
 * POST /oauth/authorize/complete with the user's JWT, then navigates
 * the browser to the redirect URL the API returned (Claude's callback
 * with the freshly minted authorization code).
 *
 * If the user is not signed in, redirects to /login?next=<currentURL>.
 * The login page already supports the next param.
 */

import { useEffect, useMemo, useState, Suspense } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { useAuth } from "@/lib/auth"
import { SentinelCTLogo } from "@/components/sentinel-logo"
import { AlertCircle, Bot, Loader2, ShieldCheck } from "lucide-react"

const REQUIRED_PARAMS = ["client_id", "redirect_uri", "code_challenge", "state"]

function ConsentScreen() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { user, loading: authLoading } = useAuth()

  const params = useMemo(() => ({
    response_type: searchParams.get("response_type"),
    client_id: searchParams.get("client_id"),
    redirect_uri: searchParams.get("redirect_uri"),
    code_challenge: searchParams.get("code_challenge"),
    code_challenge_method: searchParams.get("code_challenge_method") || "S256",
    state: searchParams.get("state"),
    scope: searchParams.get("scope") || "mcp",
  }), [searchParams])

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")

  // Validate required params client-side
  const validation = useMemo(() => {
    const missing = REQUIRED_PARAMS.filter((k) => !params[k])
    if (missing.length > 0) {
      return { ok: false, message: `Missing required parameters: ${missing.join(", ")}` }
    }
    if (params.response_type && params.response_type !== "code") {
      return { ok: false, message: `Unsupported response_type: ${params.response_type}` }
    }
    if (params.code_challenge_method !== "S256") {
      return { ok: false, message: "code_challenge_method must be S256" }
    }
    return { ok: true }
  }, [params])

  // If not signed in, bounce to /login?next=<currentURL>
  useEffect(() => {
    if (authLoading) return
    if (!validation.ok) return
    if (!user) {
      const here = window.location.pathname + window.location.search
      router.replace(`/login?next=${encodeURIComponent(here)}`)
    }
  }, [authLoading, user, router, validation.ok])

  const handleApprove = async () => {
    setSubmitting(true)
    setError("")
    try {
      const token = localStorage.getItem("token")
      if (!token) {
        const here = window.location.pathname + window.location.search
        router.replace(`/login?next=${encodeURIComponent(here)}`)
        return
      }
      const res = await fetch("/oauth/authorize/complete", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          client_id: params.client_id,
          redirect_uri: params.redirect_uri,
          code_challenge: params.code_challenge,
          code_challenge_method: params.code_challenge_method,
          state: params.state,
          scope: params.scope,
        }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(body?.error_description || body?.error || "Authorization failed")
      }
      if (!body.redirectUrl) {
        throw new Error("Server did not return a redirect URL")
      }
      window.location.href = body.redirectUrl
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.")
      setSubmitting(false)
    }
  }

  const handleCancel = () => {
    if (!params.redirect_uri) {
      router.replace("/dashboard")
      return
    }
    const sep = params.redirect_uri.includes("?") ? "&" : "?"
    const url = `${params.redirect_uri}${sep}error=access_denied` +
      (params.state ? `&state=${encodeURIComponent(params.state)}` : "")
    window.location.href = url
  }

  // Validation failure: render an error card and bail.
  if (!validation.ok) {
    return (
      <CardLayout>
        <div className="flex items-center gap-2 p-3 mb-4 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          {validation.message}
        </div>
        <p className="text-[#8b949e] text-sm">
          This page should be opened by an OAuth client (such as Claude Desktop).
          The expected query parameters were not provided.
        </p>
      </CardLayout>
    )
  }

  // Wait for auth state to settle so we don't flash unauthenticated UI.
  if (authLoading || !user) {
    return (
      <CardLayout>
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-6 h-6 animate-spin text-[#22d3ee]" />
        </div>
      </CardLayout>
    )
  }

  const clientLabel = params.client_id?.startsWith("mcp_")
    ? "An MCP client"
    : params.client_id || "An MCP client"

  return (
    <CardLayout>
      <div className="text-center mb-6">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#22d3ee]/10 border border-[#22d3ee]/30 mb-3">
          <Bot className="w-7 h-7 text-[#22d3ee]" />
        </div>
        <h2 className="text-xl font-semibold text-white">Connect to SentinelCT</h2>
        <p className="text-[#8b949e] text-sm mt-1">
          {clientLabel} is requesting access to your account.
        </p>
      </div>

      <div className="rounded-lg border border-[#30363d] bg-[#0d1117] p-4 mb-4">
        <div className="flex items-center gap-2 mb-3">
          <ShieldCheck className="w-4 h-4 text-[#22d3ee]" />
          <span className="text-sm font-medium text-white">This will let the client:</span>
        </div>
        <ul className="space-y-1.5 text-sm text-[#8b949e] pl-6 list-disc">
          <li>Search tweets and users</li>
          <li>Read tweets, replies, and threads</li>
          <li>Read trending topics and user profiles</li>
          <li>Call the SentinelCT API on your behalf</li>
        </ul>
      </div>

      <p className="text-xs text-[#8b949e] mb-4 leading-relaxed">
        Calls will be charged to your account at the same rates as the REST API.
        You can revoke access at any time from the SentinelCT dashboard.
      </p>

      <div className="rounded-lg bg-[#0d1117] border border-[#30363d] px-3 py-2 mb-5 text-xs text-[#8b949e]">
        Signed in as <span className="text-[#e6edf3] font-medium">{user.email}</span>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 mb-4 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          {error}
        </div>
      )}

      <div className="flex gap-3">
        <button
          type="button"
          onClick={handleCancel}
          disabled={submitting}
          className="flex-1 py-2.5 rounded-lg border border-[#30363d] bg-transparent text-[#e6edf3] font-medium hover:bg-[#21262d] transition-colors disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleApprove}
          disabled={submitting}
          className="flex-1 py-2.5 rounded-lg bg-[#22d3ee] text-[#0d1117] font-semibold hover:bg-[#06b6d4] transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          Approve
        </button>
      </div>
    </CardLayout>
  )
}

function CardLayout({ children }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0d1117] px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <a href="/"><SentinelCTLogo className="h-10 mx-auto" /></a>
        </div>
        <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-6">
          {children}
        </div>
      </div>
    </div>
  )
}

export default function OAuthAuthorizePage() {
  return (
    <Suspense fallback={
      <CardLayout>
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-6 h-6 animate-spin text-[#22d3ee]" />
        </div>
      </CardLayout>
    }>
      <ConsentScreen />
    </Suspense>
  )
}
