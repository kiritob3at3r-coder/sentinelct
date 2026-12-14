"use client"

import Link from "next/link"
import { useState, useEffect } from "react"
import { motion } from "framer-motion"
import { Copy, Check, ChevronRight, ExternalLink } from "lucide-react"
import { SentinelCTLogo } from "@/components/sentinel-logo"

// ── Code Tabs ───────────────────────────────────────────────────────────────
const codeExamples = {
  cURL: `curl -H "X-API-Key: sk_live_xxx" \\
  "https://api.sentinel-ct.fun/v1/user/info?username=elonmusk"

# Response:
{
  "status": "success",
  "data": {
    "userId": "44196397",
    "username": "elonmusk",
    "name": "Elon Musk",
    "followers": 237855362,
    "isBlueVerified": true
  }
}`,
  JavaScript: `const res = await fetch(
  "https://api.sentinel-ct.fun/v1/user/info?username=elonmusk",
  { headers: { "X-API-Key": "replace_me" } }
);
const { data } = await res.json();
console.log(data.username, data.followers);`,
  Python: `import requests

res = requests.get(
    "https://api.sentinel-ct.fun/v1/user/info",
    params={"username": "elonmusk"},
    headers={"X-API-Key": "replace_me"}
)
data = res.json()["data"]
print(data["username"], data["followers"])`,
}

function CodeBlock() {
  const [tab, setTab] = useState("cURL")
  const [copied, setCopied] = useState(false)

  const copy = () => {
    navigator.clipboard.writeText(codeExamples[tab])
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="code-block overflow-hidden">
      <div className="flex items-center justify-between border-b border-[#30363d] px-4 py-2">
        <div className="flex gap-1">
          {Object.keys(codeExamples).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                tab === t
                  ? "bg-[#22d3ee]/10 text-[#22d3ee]"
                  : "text-[#8b949e] hover:text-[#e6edf3]"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
        <button
          onClick={copy}
          className="flex items-center gap-1.5 text-xs text-[#8b949e] hover:text-[#e6edf3] transition-colors"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="p-4 text-sm text-[#e6edf3] overflow-x-auto leading-relaxed">
        <code>{codeExamples[tab]}</code>
      </pre>
    </div>
  )
}

// ── Endpoints ───────────────────────────────────────────────────────────────
const endpoints = [
  { category: "User", items: [
    { method: "GET", path: "/v1/user/info", desc: "Get user profile" },
    { method: "GET", path: "/v1/user/batch", desc: "Batch user profiles" },
    { method: "GET", path: "/v1/user/tweets", desc: "User timeline" },
    { method: "GET", path: "/v1/user/last_tweets", desc: "Recent tweets (fast)" },
    { method: "GET", path: "/v1/user/followers", desc: "User followers" },
    { method: "GET", path: "/v1/user/following", desc: "User following" },
    { method: "GET", path: "/v1/user/verified_followers", desc: "Verified followers" },
    { method: "GET", path: "/v1/user/mentions", desc: "Mentions of user" },
    { method: "GET", path: "/v1/user/about", desc: "Extended profile" },
    { method: "GET", path: "/v1/user/search", desc: "Search users" },
    { method: "GET", path: "/v1/user/media", desc: "Media tweets only" },
    { method: "GET", path: "/v1/user/pinned", desc: "Pinned tweet" },
  ]},
  { category: "Tweet", items: [
    { method: "GET", path: "/v1/tweet/detail", desc: "Get tweet data" },
    { method: "GET", path: "/v1/tweet/batch", desc: "Batch tweets" },
    { method: "GET", path: "/v1/tweet/replies", desc: "Tweet replies" },
    { method: "GET", path: "/v1/tweet/quotes", desc: "Quote tweets" },
    { method: "GET", path: "/v1/tweet/thread", desc: "Conversation thread" },
  ]},
  { category: "Search", items: [
    { method: "GET", path: "/v1/search/tweets", desc: "Advanced tweet search" },
    { method: "GET", path: "/v1/search/users", desc: "Search users" },
  ]},
  { category: "Trends", items: [
    { method: "GET", path: "/v1/trends", desc: "Trending topics (by location)" },
  ]},
  { category: "Lists", items: [
    { method: "GET", path: "/v1/list/details", desc: "List metadata" },
    { method: "GET", path: "/v1/list/tweets", desc: "List timeline" },
    { method: "GET", path: "/v1/list/members", desc: "List members" },
  ]},
]

// ── Pricing (loaded dynamically) ──────────────────────────────────────────

const creditCosts = [
  { type: "User profiles", cost: "18 credits" },
  { type: "Tweets / search results", cost: "15 credits" },
  { type: "Followers / following", cost: "15 credits" },
  { type: "Trends", cost: "15 credits" },
  { type: "Minimum per request", cost: "15 credits" },
]

// ── Features ────────────────────────────────────────────────────────────────
const features = [
  {
    emoji: "\uD83D\uDD0D",
    title: "Every Tweet, Every Account",
    desc: "Search tweets, users, and trends with advanced filters. Monitor any account and get notified the moment they post.",
  },
  {
    emoji: "\uD83D\uDCCB",
    title: "Spot Tokens Before Everyone Else",
    desc: "Automatically detects contract addresses in tweets — from text, links, and images. Ethereum, Solana, Base supported.",
  },
  {
    emoji: "\uD83D\uDCCA",
    title: "From Tweet to Trade in Seconds",
    desc: "Every detected token comes enriched with live price, liquidity, and market cap. Direct links to DexScreener and explorers.",
  },
  {
    emoji: "\u26A1",
    title: "Up and Running in 5 Minutes",
    desc: "One API key. 24+ REST endpoints. WebSocket streaming. Full Swagger docs. No Twitter developer account needed.",
  },
]

// ── Page ────────────────────────────────────────────────────────────────────
export default function LandingPage() {
  const [pricingPacks, setPricingPacks] = useState([])

  useEffect(() => {
    fetch("/auth/packs")
      .then(r => r.json())
      .then(body => {
        if (body.status === "success" && body.data) {
          setPricingPacks(body.data.map(p => ({
            price: `$${p.price.toLocaleString("en-US", { minimumFractionDigits: 2 })}`,
            credits: p.label,
            popular: p.popular,
          })))
        }
      })
      .catch(() => {})
  }, [])

  return (
    <div className="min-h-screen bg-[#0d1117]">
      {/* Nav */}
      <nav className="fixed top-0 w-full z-50 border-b border-[#30363d]/50 bg-[#0d1117]/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link href="/"><SentinelCTLogo className="h-8" /></Link>
          <div className="hidden md:flex items-center gap-8 text-sm text-[#8b949e]">
            <a href="#features" className="hover:text-[#e6edf3] transition-colors">Features</a>
            <a href="#mcp" className="hover:text-[#e6edf3] transition-colors">MCP</a>
            <a href="#pricing" className="hover:text-[#e6edf3] transition-colors">Pricing</a>
            <a href="#endpoints" className="hover:text-[#e6edf3] transition-colors">Endpoints</a>
            <a href="/docs" className="hover:text-[#e6edf3] transition-colors">API Docs</a>
            <Link href="/blog" className="hover:text-[#e6edf3] transition-colors">Blog</Link>
            <Link href="/faq" className="hover:text-[#e6edf3] transition-colors">FAQ</Link>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/login" className="text-sm text-[#8b949e] hover:text-[#e6edf3] transition-colors">
              Log in
            </Link>
            <Link
              href="/register"
              className="text-sm px-4 py-2 bg-[#22d3ee] text-[#0d1117] font-semibold rounded-lg hover:bg-[#06b6d4] transition-colors"
            >
              Get Started
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative pt-32 pb-20 overflow-hidden">
        <div className="absolute inset-0 animate-gradient bg-gradient-to-br from-[#0d1117] via-[#0d1117] to-[#0c2233] opacity-80" />
        <div className="absolute top-20 left-1/4 w-96 h-96 bg-[#22d3ee]/5 rounded-full blur-3xl" />
        <div className="absolute bottom-0 right-1/4 w-80 h-80 bg-[#06b6d4]/5 rounded-full blur-3xl" />

        <div className="relative max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[#30363d] bg-[#161b22] text-xs text-[#8b949e] mb-6">
              <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
              All systems operational
            </div>

            <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold text-white leading-tight">
              Real-Time{" "}<span className="gradient-text">Twitter</span>{" "}Intelligence for Crypto
            </h1>

            <p className="mt-6 text-lg md:text-xl text-[#8b949e] max-w-2xl mx-auto leading-relaxed">
              Monitor any account. Detect token contracts instantly.
              One API key, no approval needed. Credits never expire.
            </p>

            <div className="mt-8 flex flex-col sm:flex-row gap-4 justify-center">
              <Link href="/register" className="inline-flex items-center justify-center gap-2 px-8 py-3.5 bg-[#22d3ee] text-[#0d1117] font-semibold rounded-lg hover:bg-[#06b6d4] transition-all hover:shadow-lg hover:shadow-[#22d3ee]/20">
                Get Started Free <ChevronRight className="w-4 h-4" />
              </Link>
              <a href="/docs" className="inline-flex items-center justify-center gap-2 px-8 py-3.5 border border-[#30363d] text-[#e6edf3] font-semibold rounded-lg hover:bg-[#161b22] transition-colors">
                View API Docs <ExternalLink className="w-4 h-4" />
              </a>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Stats Bar */}
      <section className="border-y border-[#30363d]/50 bg-[#161b22]/50">
        <div className="max-w-5xl mx-auto px-4 py-10 grid grid-cols-2 md:grid-cols-4 gap-8">
          {[
            { value: "50ms", label: "Response Time" },
            { value: "99.9%", label: "Uptime" },
            { value: "24+", label: "Endpoints" },
            { value: "Crypto", label: "Payments" },
          ].map((s) => (
            <div key={s.label} className="text-center">
              <div className="text-3xl md:text-4xl font-bold text-white">{s.value}</div>
              <div className="text-sm text-[#8b949e] mt-1">{s.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <h2 className="text-3xl md:text-4xl font-bold text-white">What You <span className="gradient-text">Get</span></h2>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((f, i) => (
              <motion.div key={f.title} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.1, duration: 0.5 }}
                className="group p-6 rounded-xl border border-[#30363d] bg-[#161b22] hover:border-[#22d3ee]/30 transition-all hover:shadow-lg hover:shadow-[#22d3ee]/5">
                <div className="text-2xl mb-4">{f.emoji}</div>
                <h3 className="text-lg font-semibold text-white mb-2">{f.title}</h3>
                <p className="text-sm text-[#8b949e] leading-relaxed">{f.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Code Example */}
      <section className="py-20 bg-[#161b22]/30">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <h2 className="text-3xl md:text-4xl font-bold text-white">Simple <span className="gradient-text">Integration</span></h2>
            <p className="mt-3 text-[#8b949e]">One API key, one HTTP header. That&apos;s it.</p>
          </div>
          <CodeBlock />
        </div>
      </section>

      {/* MCP — Model Context Protocol */}
      <section id="mcp" className="py-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[#22d3ee]/30 bg-[#22d3ee]/5 text-xs text-[#22d3ee] mb-4">
              <span className="font-bold tracking-wider">NEW</span>
              <span className="w-1 h-1 rounded-full bg-[#22d3ee]" />
              <span>Model Context Protocol</span>
            </div>
            <h2 className="text-3xl md:text-4xl font-bold text-white">
              Plug into <span className="gradient-text">Claude</span> in 30 seconds
            </h2>
            <p className="mt-4 text-[#8b949e] max-w-2xl mx-auto">
              SentinelCT speaks MCP — the open standard Anthropic created for AI agents to call tools.
              Add it as a custom connector and Claude can search tweets, read profiles, and surface
              crypto signals on your behalf. No code required.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-4 max-w-6xl mx-auto mb-10">
            {/* Claude Desktop / Web */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5 }}
              className="rounded-xl border border-[#30363d] bg-[#161b22] p-5 hover:border-[#22d3ee]/30 transition-colors flex flex-col"
            >
              <div className="flex items-center gap-2 mb-3">
                <div className="w-7 h-7 rounded-lg bg-[#22d3ee]/10 flex items-center justify-center text-[#22d3ee] text-xs font-bold">1</div>
                <h3 className="font-semibold text-white">Claude Desktop &amp; Web</h3>
              </div>
              <p className="text-sm text-[#8b949e] mb-3">
                Settings → Connectors → <span className="text-[#e6edf3]">Add custom connector</span>, paste:
              </p>
              <code className="block text-xs text-[#22d3ee] bg-[#0d1117] border border-[#30363d] rounded-md px-3 py-2 mb-3 overflow-x-auto font-mono">
                https://sentinel-ct.fun/mcp
              </code>
              <p className="text-xs text-[#8b949e] mt-auto">
                Sign in with your SentinelCT account when prompted (OAuth 2.1 + PKCE).
              </p>
            </motion.div>

            {/* Claude Code */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1, duration: 0.5 }}
              className="rounded-xl border border-[#30363d] bg-[#161b22] p-5 hover:border-[#22d3ee]/30 transition-colors flex flex-col"
            >
              <div className="flex items-center gap-2 mb-3">
                <div className="w-7 h-7 rounded-lg bg-[#22d3ee]/10 flex items-center justify-center text-[#22d3ee] text-xs font-bold">2</div>
                <h3 className="font-semibold text-white">Claude Code (CLI)</h3>
              </div>
              <p className="text-sm text-[#8b949e] mb-3">
                Run this once in your terminal:
              </p>
              <pre className="text-xs text-[#22d3ee] bg-[#0d1117] border border-[#30363d] rounded-md px-3 py-2 mb-3 overflow-x-auto font-mono leading-relaxed"><code>{`claude mcp add --transport http \\
  sentinelct \\
  https://sentinel-ct.fun/mcp \\
  --header "X-API-Key: sk_live_..."`}</code></pre>
              <p className="text-xs text-[#8b949e] mt-auto">
                Grab your API key from the <Link href="/dashboard/api-key" className="text-[#22d3ee] hover:underline">dashboard</Link>.
              </p>
            </motion.div>

            {/* Any MCP client */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.2, duration: 0.5 }}
              className="rounded-xl border border-[#30363d] bg-[#161b22] p-5 hover:border-[#22d3ee]/30 transition-colors flex flex-col"
            >
              <div className="flex items-center gap-2 mb-3">
                <div className="w-7 h-7 rounded-lg bg-[#22d3ee]/10 flex items-center justify-center text-[#22d3ee] text-xs font-bold">3</div>
                <h3 className="font-semibold text-white">Any MCP client</h3>
              </div>
              <p className="text-sm text-[#8b949e] mb-3">
                Drop into your <code className="text-[#22d3ee] text-xs">mcp.json</code>:
              </p>
              <pre className="text-xs text-[#22d3ee] bg-[#0d1117] border border-[#30363d] rounded-md px-3 py-2 mb-3 overflow-x-auto font-mono leading-relaxed"><code>{`{
  "mcpServers": {
    "sentinelct": {
      "url": "https://sentinel-ct.fun/mcp",
      "headers": {
        "X-API-Key": "replace_me"
      }
    }
  }
}`}</code></pre>
              <p className="text-xs text-[#8b949e] mt-auto">
                Cursor, Cline, Continue, Zed — anything that speaks MCP.
              </p>
            </motion.div>
          </div>

          {/* Tool list */}
          <div className="max-w-6xl mx-auto rounded-xl border border-[#30363d] bg-[#161b22] overflow-hidden">
            <div className="px-5 py-3 border-b border-[#30363d] bg-[#0d1117]/50 flex items-center justify-between flex-wrap gap-2">
              <h3 className="font-semibold text-white">12 tools your agent gets out of the box</h3>
              <span className="text-xs text-[#8b949e]">Read-only · Same credit pricing as REST</span>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3">
              {[
                { name: "search_tweets",          desc: "Advanced X search with operators" },
                { name: "search_users",           desc: "Find users by name or keyword" },
                { name: "get_user_profile",       desc: "Profile, bio, follower stats" },
                { name: "get_user_recent_tweets", desc: "Latest tweets from a user" },
                { name: "get_user_tweets",        desc: "Paginated user timeline" },
                { name: "get_user_followers",     desc: "Who follows a user" },
                { name: "get_user_following",     desc: "Who a user follows" },
                { name: "get_tweet",              desc: "Full tweet object by ID" },
                { name: "get_tweet_replies",      desc: "Replies to a tweet" },
                { name: "get_tweet_thread",       desc: "Full conversation thread" },
                { name: "get_list_tweets",        desc: "Timeline of any X list" },
                { name: "get_trends",             desc: "Trending topics by location" },
              ].map((t) => (
                <div key={t.name} className="px-4 py-3 border-b border-r border-[#30363d]/50 last:border-b-0 hover:bg-[#21262d]/50 transition-colors">
                  <code className="text-xs text-[#22d3ee] font-mono">{t.name}</code>
                  <div className="text-xs text-[#8b949e] mt-1">{t.desc}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="text-center mt-8">
            <p className="text-sm text-[#8b949e]">
              Built on the official{" "}
              <a href="https://modelcontextprotocol.io" target="_blank" rel="noopener noreferrer" className="text-[#22d3ee] hover:underline inline-flex items-center gap-1">
                Model Context Protocol <ExternalLink className="w-3 h-3" />
              </a>
              {" "}— works with any MCP-compatible client.
            </p>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="py-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <h2 className="text-3xl md:text-4xl font-bold text-white">Simple Pricing — <span className="gradient-text">Pay as You Go</span></h2>
            <p className="mt-3 text-[#8b949e] max-w-lg mx-auto">Buy credits with crypto. Use them on any endpoint. No subscriptions. No commitments. Credits never expire.</p>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {pricingPacks.map((p) => (
              <div key={p.price} className={`relative p-5 rounded-xl border transition-all hover:shadow-lg ${p.popular ? "border-[#22d3ee]/50 bg-[#22d3ee]/5 hover:shadow-[#22d3ee]/10" : "border-[#30363d] bg-[#161b22] hover:border-[#30363d] hover:shadow-[#22d3ee]/5"}`}>
                {p.popular && <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-3 py-0.5 bg-[#22d3ee] text-[#0d1117] text-[10px] font-bold rounded-full uppercase tracking-wider">Popular</div>}
                <div className="text-2xl font-bold text-white">{p.price}</div>
                <div className="text-sm text-[#22d3ee] font-medium mt-1">{p.credits} credits</div>
              </div>
            ))}
          </div>
          <div className="mt-12 max-w-2xl mx-auto">
            <h3 className="text-lg font-semibold text-white mb-4 text-center">Credit Costs</h3>
            <div className="rounded-xl border border-[#30363d] overflow-hidden">
              <table className="w-full text-sm">
                <thead><tr className="border-b border-[#30363d] bg-[#161b22]">
                  <th className="text-left px-4 py-3 text-[#8b949e] font-medium">Endpoint Type</th>
                  <th className="text-right px-4 py-3 text-[#8b949e] font-medium">Cost per item</th>
                </tr></thead>
                <tbody>{creditCosts.map((c) => (
                  <tr key={c.type} className="border-b border-[#30363d]/50 last:border-0">
                    <td className="px-4 py-3 text-[#e6edf3]">{c.type}</td>
                    <td className="px-4 py-3 text-right text-[#22d3ee] font-medium">{c.cost}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </div>
          <div className="mt-10 max-w-2xl mx-auto">
            <h3 className="text-lg font-semibold text-white mb-2 text-center">Rate Limits</h3>
            <p className="text-sm text-[#8b949e] text-center mb-4">Your rate limit increases as you invest more:</p>
            <div className="rounded-xl border border-[#30363d] overflow-hidden">
              <table className="w-full text-sm">
                <thead><tr className="border-b border-[#30363d] bg-[#161b22]">
                  <th className="text-left px-4 py-3 text-[#8b949e] font-medium">Total Spent</th>
                  <th className="text-right px-4 py-3 text-[#8b949e] font-medium">Rate Limit</th>
                  <th className="text-right px-4 py-3 text-[#8b949e] font-medium hidden sm:table-cell">Burst</th>
                </tr></thead>
                <tbody>
                  {[
                    { spent: "Free", rate: "30 req/min", burst: "2 req/sec" },
                    { spent: "$5+", rate: "60 req/min", burst: "5 req/sec" },
                    { spent: "$50+", rate: "100 req/min", burst: "10 req/sec" },
                    { spent: "$100+", rate: "150 req/min", burst: "15 req/sec" },
                    { spent: "$250+", rate: "300 req/min", burst: "30 req/sec" },
                    { spent: "$500+", rate: "500 req/min", burst: "50 req/sec" },
                    { spent: "$1,250+", rate: "1,000 req/min", burst: "100 req/sec" },
                    { spent: "$2,500+", rate: "2,000 req/min", burst: "200 req/sec" },
                  ].map((r) => (
                    <tr key={r.spent} className="border-b border-[#30363d]/50 last:border-0">
                      <td className="px-4 py-3 text-[#e6edf3]">{r.spent}</td>
                      <td className="px-4 py-3 text-right text-[#22d3ee] font-medium">{r.rate}</td>
                      <td className="px-4 py-3 text-right text-[#8b949e] hidden sm:table-cell">{r.burst}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* Endpoints */}
      <section id="endpoints" className="py-20 bg-[#161b22]/30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <h2 className="text-3xl md:text-4xl font-bold text-white">24+ Endpoints — <span className="gradient-text">Everything You Need</span></h2>
            <p className="mt-3 text-[#8b949e] max-w-lg mx-auto">User profiles, tweets, search, trends, followers, and real-time streaming. Full pagination and documentation. <a href="/docs" className="text-[#22d3ee] hover:underline">View full docs</a></p>
          </div>
          <div className="grid md:grid-cols-2 gap-6">
            {endpoints.map((group) => (
              <div key={group.category} className="rounded-xl border border-[#30363d] bg-[#161b22] overflow-hidden">
                <div className="px-4 py-3 border-b border-[#30363d] bg-[#0d1117]/50">
                  <h3 className="font-semibold text-white">{group.category}</h3>
                </div>
                <div className="divide-y divide-[#30363d]/50">
                  {group.items.map((ep) => (
                    <div key={ep.path} className="px-4 py-2.5 flex items-center gap-3 hover:bg-[#21262d]/50 transition-colors">
                      <span className="px-1.5 py-0.5 text-[10px] font-bold bg-green-500/10 text-green-400 rounded">{ep.method}</span>
                      <code className="text-xs text-[#e6edf3] font-mono flex-1">{ep.path}</code>
                      <span className="text-xs text-[#8b949e] hidden sm:block">{ep.desc}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20">
        <div className="max-w-3xl mx-auto px-4 text-center">
          <h2 className="text-3xl md:text-4xl font-bold text-white">Ready to <span className="gradient-text">Start</span>?</h2>
          <p className="mt-4 text-lg text-[#8b949e]">Create a free account and get 10,000 credits to explore.</p>
          <div className="mt-8">
            <Link href="/register" className="inline-flex items-center justify-center gap-2 px-8 py-3.5 bg-[#22d3ee] text-[#0d1117] font-semibold rounded-lg hover:bg-[#06b6d4] transition-all hover:shadow-lg hover:shadow-[#22d3ee]/20">
              Get Started Free <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#30363d]/50 bg-[#0d1117]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="flex flex-col md:flex-row justify-between items-center gap-6">
            <div>
              <SentinelCTLogo className="h-8" />
              <p className="text-sm text-[#8b949e] mt-1">The Twitter API alternative built for crypto traders and developers</p>
              <p className="text-xs text-[#8b949e] mt-1">24/7 Support via <a href="https://t.me/sentinelct" target="_blank" rel="noopener noreferrer" className="text-[#22d3ee] hover:underline">Telegram</a> and <a href="mailto:support.sentinelct@gmail.com" className="text-[#22d3ee] hover:underline">Email</a> &middot; <Link href="/blog" className="text-[#22d3ee] hover:underline">Read our blog</Link></p>
            </div>
            <div className="flex flex-wrap items-center gap-6 text-sm text-[#8b949e]">
              <a href="/docs" className="hover:text-[#e6edf3] transition-colors">Docs</a>
              <Link href="/blog" className="hover:text-[#e6edf3] transition-colors">Blog</Link>
              <Link href="/faq" className="hover:text-[#e6edf3] transition-colors">FAQ</Link>
              <Link href="/dashboard" className="hover:text-[#e6edf3] transition-colors">Dashboard</Link>
              <a href="https://x.com/sentinel_ct" target="_blank" rel="noopener noreferrer" className="hover:text-[#e6edf3] transition-colors flex items-center gap-1.5" title="Follow @sentinel_ct">
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
                Follow @sentinel_ct
              </a>
              <a href="https://t.me/sentinelct" target="_blank" rel="noopener noreferrer" className="hover:text-[#e6edf3] transition-colors flex items-center gap-1.5" title="Join Community">
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor"><path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.479.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg>
                Join Community
              </a>
            </div>
          </div>
          <div className="mt-8 pt-6 border-t border-[#30363d]/50 flex flex-col sm:flex-row justify-between items-center gap-4">
            <div className="flex flex-wrap gap-6 text-xs text-[#8b949e]">
              <Link href="/terms" className="hover:text-[#e6edf3] transition-colors">Terms of Service</Link>
              <Link href="/privacy" className="hover:text-[#e6edf3] transition-colors">Privacy Policy</Link>
              <Link href="/cookies" className="hover:text-[#e6edf3] transition-colors">Cookie Policy</Link>
            </div>
            <div className="text-xs text-[#8b949e]">
              &copy; {new Date().getFullYear()} SentinelCT. All rights reserved.
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
