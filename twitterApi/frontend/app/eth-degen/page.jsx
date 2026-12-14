"use client"

import { useState, useEffect, useCallback, useRef, useMemo } from "react"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"

function NeonStyles() {
  return (
    <style>{`
      @import url('https://fonts.googleapis.com/css2?family=Orbitron:wght@400;700;900&family=Share+Tech+Mono&display=swap');

      .neon-root {
        --cyan: #00f0ff;
        --magenta: #ff00aa;
        --purple: #7c3aed;
        --void: #06080f;
        --panel: #0a0e1a;
        --border: rgba(0,240,255,0.12);
        font-family: 'Share Tech Mono', 'JetBrains Mono', monospace;
        background: var(--void);
        position: relative;
        min-height: 100vh;
      }

      /* Dot grid background */
      .neon-root::before {
        content: '';
        position: fixed;
        inset: 0;
        background-image: radial-gradient(rgba(0,240,255,0.07) 1px, transparent 1px);
        background-size: 24px 24px;
        pointer-events: none;
        z-index: 0;
      }

      /* Vignette */
      .neon-root::after {
        content: '';
        position: fixed;
        inset: 0;
        background: radial-gradient(ellipse at center, transparent 50%, rgba(6,8,15,0.8) 100%);
        pointer-events: none;
        z-index: 0;
      }

      /* Scanline sweep */
      @keyframes neon-scan {
        0% { top: -10%; }
        100% { top: 110%; }
      }
      .neon-scanline {
        position: fixed;
        left: 0; right: 0;
        height: 60px;
        background: linear-gradient(180deg, transparent, rgba(0,240,255,0.03), rgba(255,0,170,0.02), transparent);
        z-index: 1;
        pointer-events: none;
        animation: neon-scan 6s linear infinite;
      }

      /* Glitch title */
      @keyframes glitch {
        0%, 93%, 100% { transform: none; text-shadow: 0 0 10px rgba(0,240,255,0.5), 0 0 30px rgba(0,240,255,0.2); }
        94% { transform: translate(-2px, 1px); text-shadow: -2px 0 #ff00aa, 2px 0 #00f0ff; }
        95% { transform: translate(2px, -1px); text-shadow: 2px 0 #ff00aa, -2px 0 #00f0ff; }
        96% { transform: translate(-1px, 0); text-shadow: -1px 0 #ff00aa, 1px 0 #00f0ff; }
      }
      .glitch-text {
        animation: glitch 4s ease-in-out infinite;
        font-family: 'Orbitron', sans-serif;
      }

      /* Animated gradient border */
      @keyframes border-flow {
        0% { background-position: 0% 50%; }
        50% { background-position: 100% 50%; }
        100% { background-position: 0% 50%; }
      }
      .neon-panel {
        position: relative;
        background: var(--panel);
        border-radius: 8px;
        overflow: hidden;
      }
      .neon-panel::before {
        content: '';
        position: absolute;
        inset: 0;
        border-radius: 8px;
        padding: 1px;
        background: linear-gradient(135deg, var(--cyan), var(--magenta), var(--purple), var(--cyan));
        background-size: 300% 300%;
        animation: border-flow 6s ease infinite;
        -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
        -webkit-mask-composite: xor;
        mask-composite: exclude;
        pointer-events: none;
        z-index: 1;
      }

      /* Panel glow pulse */
      @keyframes neon-glow {
        0%, 100% { box-shadow: 0 0 8px rgba(0,240,255,0.1), inset 0 0 8px rgba(0,240,255,0.02); }
        50% { box-shadow: 0 0 20px rgba(0,240,255,0.2), 0 0 40px rgba(255,0,170,0.05), inset 0 0 15px rgba(0,240,255,0.03); }
      }
      .neon-glow {
        animation: neon-glow 4s ease-in-out infinite;
      }

      /* Neon pulse for live indicator */
      @keyframes neon-pulse-dot {
        0%, 100% { box-shadow: 0 0 4px #00f0ff, 0 0 8px #00f0ff; opacity: 1; }
        50% { box-shadow: 0 0 8px #00f0ff, 0 0 16px #00f0ff, 0 0 24px rgba(0,240,255,0.3); opacity: 0.8; }
      }
      .neon-live-dot {
        animation: neon-pulse-dot 1.5s ease-in-out infinite;
      }

      /* Table styling */
      .neon-table thead tr {
        background: linear-gradient(90deg, rgba(0,240,255,0.06), rgba(255,0,170,0.03), rgba(0,240,255,0.06)) !important;
      }
      .neon-table thead th {
        position: sticky;
        top: 0;
        z-index: 2;
        background: #0a0e1a;
      }
      .neon-table th {
        color: #00f0ff !important;
        font-family: 'Share Tech Mono', monospace;
        letter-spacing: 0.08em;
        text-shadow: 0 0 8px rgba(0,240,255,0.3);
      }
      .neon-table tbody tr {
        transition: all 0.2s ease;
        border-bottom: 1px solid rgba(0,240,255,0.06);
      }
      .neon-table tbody tr:hover {
        background: rgba(0,240,255,0.04) !important;
        box-shadow: inset 3px 0 0 #00f0ff, 0 0 15px rgba(0,240,255,0.05);
      }

      /* Header bar */
      .neon-header {
        background: linear-gradient(90deg, rgba(0,240,255,0.05), transparent 40%, transparent 60%, rgba(255,0,170,0.05));
        border-bottom: 1px solid rgba(0,240,255,0.1);
        position: relative;
      }
      .neon-header::after {
        content: '';
        position: absolute;
        bottom: -1px;
        left: 0;
        right: 0;
        height: 1px;
        background: linear-gradient(90deg, var(--cyan), var(--magenta), var(--cyan));
        background-size: 200% 100%;
        animation: border-flow 4s ease infinite;
        opacity: 0.4;
      }

      /* Inputs */
      input[type="number"].neon-input {
        background: rgba(6,8,15,0.8) !important;
        border: 1px solid rgba(0,240,255,0.15) !important;
        color: #00f0ff !important;
        font-family: 'Share Tech Mono', monospace;
        transition: all 0.2s ease;
      }
      input[type="number"].neon-input:focus {
        border-color: rgba(0,240,255,0.5) !important;
        box-shadow: 0 0 10px rgba(0,240,255,0.15), inset 0 0 6px rgba(0,240,255,0.05);
      }
      input[type="number"].neon-input::placeholder {
        color: rgba(0,240,255,0.2) !important;
      }

      /* Fade-in animation */
      @keyframes neon-fadein {
        from { opacity: 0; transform: translateY(-6px); filter: blur(2px); }
        to { opacity: 1; transform: translateY(0); filter: blur(0); }
      }
      .neon-fadein {
        animation: neon-fadein 0.3s ease-out;
      }

      /* Text glow utility */
      .text-glow-cyan { text-shadow: 0 0 8px rgba(0,240,255,0.4); }
      .text-glow-magenta { text-shadow: 0 0 8px rgba(255,0,170,0.4); }

      /* Scrollbar */
      .neon-root ::-webkit-scrollbar { width: 4px; }
      .neon-root ::-webkit-scrollbar-track { background: transparent; }
      .neon-root ::-webkit-scrollbar-thumb { background: rgba(0,240,255,0.2); border-radius: 2px; }
      .neon-root ::-webkit-scrollbar-thumb:hover { background: rgba(0,240,255,0.4); }

      /* Row blink on update */
      @keyframes row-blink {
        0%, 100% { background: transparent; }
        25% { background: rgba(0,240,255,0.12); }
        50% { background: transparent; }
        75% { background: rgba(0,240,255,0.08); }
      }
      .neon-table tbody tr.row-blink { animation: row-blink 1.5s ease-out; }
      .light-mode .neon-table tbody tr.row-blink {
        animation-name: row-blink-light;
      }
      @keyframes row-blink-light {
        0%, 100% { background: transparent; }
        25% { background: rgba(0,102,255,0.1); }
        50% { background: transparent; }
        75% { background: rgba(0,102,255,0.06); }
      }

      /* ═══════════════ LIGHT MODE ═══════════════ */
      .neon-root.light-mode {
        --cyan: #0066ff;
        --magenta: #d6336c;
        --purple: #7c3aed;
        --void: #f5f5f5;
        --panel: #ffffff;
        --border: rgba(0,0,0,0.08);
        background: #f5f5f5;
        color: #1a1a2e;
      }

      /* Hide dark-only effects */
      .neon-root.light-mode::before,
      .neon-root.light-mode::after,
      .neon-root.light-mode .neon-scanline { display: none !important; }
      .neon-root.light-mode .glitch-text { animation: none !important; text-shadow: none !important; }
      .neon-root.light-mode .neon-glow { animation: none !important; box-shadow: 0 1px 4px rgba(0,0,0,0.06) !important; }
      .neon-root.light-mode .neon-live-dot { animation: none !important; box-shadow: 0 0 4px #0066ff !important; }
      .neon-root.light-mode .text-glow-cyan,
      .neon-root.light-mode .text-glow-magenta { text-shadow: none !important; }

      /* Panels */
      .neon-root.light-mode .neon-panel { background: #ffffff; border: 1px solid #e2e5ea; }
      .neon-root.light-mode .neon-panel::before { display: none !important; }

      /* Header */
      .neon-root.light-mode .neon-header { background: #ffffff; border-bottom: 1px solid #e2e5ea; }
      .neon-root.light-mode .neon-header::after { display: none !important; }

      /* Table */
      .neon-root.light-mode .neon-table thead tr { background: #fafafa !important; }
      .neon-root.light-mode .neon-table thead th { background: #fafafa !important; color: #374151 !important; text-shadow: none !important; }
      .neon-root.light-mode .neon-table tbody tr { border-bottom: 1px solid #f0f1f3 !important; }
      .neon-root.light-mode .neon-table tbody tr:hover { background: rgba(0,102,255,0.04) !important; box-shadow: inset 3px 0 0 #0066ff, 0 0 0 transparent !important; }

      /* Inputs */
      .neon-root.light-mode input.neon-input,
      .neon-root.light-mode input[type="number"].neon-input { background: #f5f5f5 !important; border: 1px solid #d1d5db !important; color: #1a1a2e !important; }
      .neon-root.light-mode input.neon-input:focus,
      .neon-root.light-mode input[type="number"].neon-input:focus { border-color: #0066ff !important; box-shadow: 0 0 0 2px rgba(0,102,255,0.12) !important; }
      .neon-root.light-mode input.neon-input::placeholder,
      .neon-root.light-mode input[type="number"].neon-input::placeholder { color: #9ca3af !important; }

      /* Scrollbar light */
      .neon-root.light-mode ::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.12); }
      .neon-root.light-mode ::-webkit-scrollbar-thumb:hover { background: rgba(0,0,0,0.22); }

      /* ── Bulk Tailwind color overrides ── */
      /* Text colors */
      .light-mode [class*="text-[#00f0ff]"] { color: #0066ff !important; }
      .light-mode [class*="text-[#ff00aa]"] { color: #d6336c !important; }
      .light-mode [class*="text-[#5a7a9a]"] { color: #4b5563 !important; }
      .light-mode [class*="text-[#2a3a5a]"] { color: #9ca3af !important; }
      .light-mode [class*="text-[#15192a]"] { color: #d1d5db !important; }
      .light-mode [class*="text-[#a78bfa]"] { color: #7c3aed !important; }

      /* Dark backgrounds → light */
      .light-mode [class*="bg-[#0a0e1a]"] { background-color: #fafafa !important; }
      .light-mode [class*="bg-[#0d1225]"] { background-color: #f0f0f0 !important; }
      .light-mode [class*="bg-[#06080f]"] { background-color: #f5f5f5 !important; }

      /* Borders → neutral */
      .light-mode [class*="border-[#00f0ff]"] { border-color: #d1d5db !important; }
    `}</style>
  )
}

const DEX_SHORT = {
  uniswap_v2: "UNI V2",
  uniswap_v3: "UNI V3",
  uniswap_v4: "UNI V4",
  sushiswap_v2: "SUSHI V2",
  sushiswap_v3: "SUSHI V3",
  pancakeswap_v2: "CAKE V2",
  pancakeswap_v3: "CAKE V3",
}

function shortAddr(addr) {
  if (!addr || addr.length < 10) return addr || ""
  return addr.slice(0, 6) + "..." + addr.slice(-4)
}

const QUOTE_SYMBOLS = {
  "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2": "ETH",
  "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48": "USDC",
  "0xdac17f958d2ee523a2206206994597c13d831ec7": "USDT",
  "0x6b175474e89094c44da98b954eedeac495271d0f": "DAI",
  "0x2260fac5e5542a773aa44fbcfedf7c193bc2c599": "WBTC",
  "0x0000000000000000000000000000000000000000": "ETH",
}

function quoteSym(t) {
  if (t.quoteToken) return QUOTE_SYMBOLS[t.quoteToken.toLowerCase()] || "ETH"
  return "ETH"
}

const VERDICT_COLORS = {
  STRONG_BUY: "bg-[#00f0ff]/15 text-[#00f0ff]",
  BUY: "bg-[#00cc33]/20 text-[#00cc33]",
  NEUTRAL: "bg-[#ffb000]/20 text-[#ff00aa]",
  CAUTION: "bg-[#ff8800]/20 text-[#ff8800]",
  AVOID: "bg-red-500/15 text-red-500",
}

const UPDATE_ICONS = {
  burn: { icon: "🔥", color: "text-orange-400" },
  lock: { icon: "🔒", color: "text-cyan-400" },
  social: { icon: "💎", color: "text-purple-400" },
  buy: { icon: "💰", color: "text-[#00f0ff]" },
  signal: { icon: "📡", color: "text-cyan-400" },
  spike: { icon: "🚀", color: "text-green-400" },
  dump: { icon: "💀", color: "text-red-400" },
}

function timeAgo(date) {
  const s = Math.floor((Date.now() - new Date(date).getTime()) / 1000)
  if (s < 60) return `${s}s`
  if (s < 3600) return `${Math.floor(s / 60)}m`
  if (s < 86400) return `${Math.floor(s / 3600)}h`
  return `${Math.floor(s / 86400)}d`
}

function fmt(n) {
  if (n == null) return "-"
  if (n >= 1e9) return `${(n / 1e9).toFixed(1)}B`
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`
  return n.toFixed?.(1) ?? n
}

function fmtInt(n) {
  if (n == null) return "-"
  if (n >= 1e9) return `${(n / 1e9).toFixed(1)}B`
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`
  return String(Math.round(n))
}

function Check({ ok, label }) {
  if (ok === null || ok === undefined) return <span className="text-[#2a3a5a]" title={label}>?</span>
  return ok
    ? <span className="text-[#00f0ff]" title={`${label}: Yes`}>&#10003;</span>
    : <span className="text-red-400" title={`${label}: No`}>&#10007;</span>
}

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false)
  const onClick = (e) => {
    e.stopPropagation()
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 1200)
  }
  return (
    <button onClick={onClick} className="ml-1 text-[#2a3a5a] hover:text-[#5a7a9a] transition-colors" title="Copy address">
      {copied ? (
        <span className="text-[#00f0ff] text-[10px] font-medium">OK</span>
      ) : (
        <svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor">
          <path d="M0 6.75C0 5.784.784 5 1.75 5h1.5a.75.75 0 010 1.5h-1.5a.25.25 0 00-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 00.25-.25v-1.5a.75.75 0 011.5 0v1.5A1.75 1.75 0 019.25 16h-7.5A1.75 1.75 0 010 14.25z"/>
          <path d="M5 1.75C5 .784 5.784 0 6.75 0h7.5C15.216 0 16 .784 16 1.75v7.5A1.75 1.75 0 0114.25 11h-7.5A1.75 1.75 0 015 9.25zm1.75-.25a.25.25 0 00-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 00.25-.25v-7.5a.25.25 0 00-.25-.25z"/>
        </svg>
      )}
    </button>
  )
}

// X (Twitter) icon SVG path
const X_PATH = "M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"

function TwitterIcon({ status, url, handle, followers }) {
  // Color based on status
  let colorClass = "text-[#15192a]" // no twitter
  let title = "No Twitter"
  if (url) {
    if (status === "suspended" || status === "not_found") {
      colorClass = "text-red-500"
      title = status === "suspended" ? "Twitter: Suspended" : "Twitter: Not found"
    } else if (status === "narrative") {
      colorClass = "text-amber-400"
      title = "Narrative (linked to a post)"
    } else if (status === "community") {
      colorClass = "text-[#00f0ff]"
      title = `Twitter: Community${followers ? ` (${fmt(followers)} followers)` : ""}`
    } else if (status === "active") {
      colorClass = "text-[#5a7a9a]"
      title = `@${handle || "?"}${followers ? ` (${fmt(followers)} followers)` : ""}`
    } else {
      // status null/error — has URL but not validated yet
      colorClass = "text-[#5a7a9a]"
      title = `@${handle || "Twitter"}`
    }
  }

  const icon = (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" className={`${colorClass} ${url ? "hover:brightness-125" : ""} transition-colors inline`}>
      <path d={X_PATH}/>
    </svg>
  )

  const followerTag = followers ? (
    <span className="text-[10px] text-[#2a3a5a] ml-0.5">{fmtInt(followers)}</span>
  ) : null

  if (url) {
    return <span className="inline-flex items-center"><a href={url} target="_blank" rel="noopener noreferrer" title={title}>{icon}</a>{followerTag}</span>
  }
  return <span title={title}>{icon}</span>
}

function SocialIcons({ t }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <TwitterIcon
        status={t.twitterStatus}
        url={t.twitterUrl}
        handle={t.twitterHandle}
        followers={t.twitterFollowers}
      />
      {/* Website */}
      {t.websiteUrl ? (
        <a href={t.websiteUrl} target="_blank" rel="noopener noreferrer" className="text-[#5a7a9a] hover:text-[#00f0ff] transition-colors" title="Website">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10 15.3 15.3 0 014-10z"/>
          </svg>
        </a>
      ) : (
        <span className="text-[#15192a]">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10 15.3 15.3 0 014-10z"/>
          </svg>
        </span>
      )}
      {/* Telegram */}
      {t.telegramUrl ? (
        <a href={t.telegramUrl} target="_blank" rel="noopener noreferrer" className="text-[#5a7a9a] hover:text-[#00f0ff] transition-colors" title="Telegram">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
            <path d="M11.944 0A12 12 0 000 12a12 12 0 0012 12 12 12 0 0012-12A12 12 0 0012 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 01.171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.479.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/>
          </svg>
        </a>
      ) : (
        <span className="text-[#15192a]">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
            <path d="M11.944 0A12 12 0 000 12a12 12 0 0012 12 12 12 0 0012-12A12 12 0 0012 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 01.171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.479.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/>
          </svg>
        </span>
      )}
    </span>
  )
}

function ChartPopup({ tokenAddress, symbol, zIndex, onClose, onFocus, theme, chain }) {
  const [pos, setPos] = useState({ x: Math.max(0, window.innerWidth / 2 - 350), y: 80 })
  const [size, setSize] = useState({ w: 700, h: 500 })
  const dragRef = useRef(null)
  const resizeRef = useRef(null)

  useEffect(() => {
    const onMouseMove = (e) => {
      if (dragRef.current) {
        setPos(p => ({ x: p.x + e.movementX, y: p.y + e.movementY }))
      }
      if (resizeRef.current) {
        setSize(s => ({ w: Math.max(400, s.w + e.movementX), h: Math.max(300, s.h + e.movementY) }))
      }
    }
    const onMouseUp = () => { dragRef.current = false; resizeRef.current = false }
    window.addEventListener("mousemove", onMouseMove)
    window.addEventListener("mouseup", onMouseUp)
    return () => { window.removeEventListener("mousemove", onMouseMove); window.removeEventListener("mouseup", onMouseUp) }
  }, [])

  const chainSlug = chain === "SOL" ? "solana" : "ethereum"
  const chartUrl = `https://dexscreener.com/${chainSlug}/${tokenAddress}?embed=1&theme=${theme === "light" ? "light" : "dark"}`

  return (
    <div
      onMouseDown={onFocus}
      style={{ position: "fixed", left: pos.x, top: pos.y, width: size.w, height: size.h, zIndex, boxShadow: "0 0 30px rgba(0,240,255,0.2), 0 0 60px rgba(255,0,170,0.05)" }}
      className="neon-panel flex flex-col rounded-lg overflow-hidden"
    >
      {/* Title bar — draggable */}
      <div
        className="flex items-center justify-between px-3 py-1.5 bg-[#0a0e1a] border-b border-[#00f0ff]/10 cursor-move select-none shrink-0"
        onMouseDown={(e) => { e.stopPropagation(); onFocus(); dragRef.current = true }}
      >
        <span className="text-[12px] font-semibold text-[#00f0ff]">{symbol || "Chart"}</span>
        <button onClick={onClose} className="text-[#5a7a9a] hover:text-[#00f0ff] transition-colors text-[14px] leading-none px-1">&times;</button>
      </div>
      {/* Chart iframe */}
      <div className="flex-1 min-h-0">
        <iframe src={chartUrl} className="w-full h-full border-0" allow="clipboard-write" />
      </div>
      {/* Resize handle */}
      <div
        className="absolute bottom-0 right-0 w-4 h-4 cursor-nwse-resize"
        onMouseDown={(e) => { e.preventDefault(); onFocus(); resizeRef.current = true }}
      >
        <svg width="16" height="16" viewBox="0 0 16 16" className="text-[#1a2040]" fill="currentColor">
          <path d="M14 14H10L14 10V14ZM14 8L8 14H6L14 6V8Z" />
        </svg>
      </div>
    </div>
  )
}

function safetyScore(t, chain) {
  let passed = 0, total = 0
  if (chain === "SOL") {
    // SOL: !MintAuth + !FreezeAuth + LowRugScore
    if (t.isMintable != null) { total++; if (!t.isMintable) passed++ }
    if (t.isFreezable != null) { total++; if (!t.isFreezable) passed++ }
    if (t.rugScore != null) { total++; if (t.rugScore <= 500) passed++ }
  } else {
    // ETH: Verified + !Honeypot + !Mintable + Renounced
    if (t.isVerified != null) { total++; if (t.isVerified) passed++ }
    if (t.isHoneypot != null) { total++; if (!t.isHoneypot) passed++ }
    if (t.isMintable != null) { total++; if (!t.isMintable) passed++ }
    if (t.isRenounced != null) { total++; if (t.isRenounced) passed++ }
  }
  return { passed, total }
}

function SafetyBadge({ t, chain }) {
  const { passed, total } = safetyScore(t, chain)
  if (total === 0) return <span className="text-[#2a3a5a]">-</span>
  const color = passed === total ? "text-emerald-400" : passed >= (chain === "SOL" ? 2 : 3) ? "text-[#00f0ff]" : passed >= (chain === "SOL" ? 1 : 2) ? "text-amber-400" : "text-red-400"
  return <span className={`font-semibold text-[12px] ${color}`}>{passed}/{total}</span>
}

function LpPopup({ t, onClose }) {
  const [pos, setPos] = useState({ x: Math.max(0, window.innerWidth / 2 - 150), y: 120 })
  const dragRef = useRef(null)
  const popRef = useRef(null)

  useEffect(() => {
    const onMouseMove = (e) => {
      if (dragRef.current) setPos(p => ({ x: p.x + e.movementX, y: p.y + e.movementY }))
    }
    const onMouseUp = () => { dragRef.current = false }
    window.addEventListener("mousemove", onMouseMove)
    window.addEventListener("mouseup", onMouseUp)
    return () => { window.removeEventListener("mousemove", onMouseMove); window.removeEventListener("mouseup", onMouseUp) }
  }, [])

  const isBurn = t.lpBurnPct > 0
  const isLock = t.lpLockPct > 0
  const txHash = isBurn ? t.lpBurnTxHash : t.lpLockTxHash

  return (
    <div
      ref={popRef}
      style={{ position: "fixed", left: pos.x, top: pos.y, zIndex: 9999, width: 300, boxShadow: "0 0 30px rgba(0,240,255,0.2), 0 0 60px rgba(255,0,170,0.05)" }}
      className="neon-panel flex flex-col rounded-lg overflow-hidden"
    >
      <div
        className="flex items-center justify-between px-3 py-1.5 bg-[#0a0e1a] border-b border-[#00f0ff]/10 cursor-move select-none shrink-0"
        onMouseDown={(e) => { e.stopPropagation(); dragRef.current = true }}
      >
        <span className="text-[12px] font-semibold text-[#00f0ff]">LP Status — {t.symbol || "?"}</span>
        <button onClick={onClose} className="text-[#5a7a9a] hover:text-[#00f0ff] transition-colors text-[14px] leading-none px-1">&times;</button>
      </div>
      <div className="p-3 space-y-2 text-[12px]">
        {isBurn && (
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="text-[14px]">{"\uD83D\uDD25"}</span>
              <span className="text-orange-400 font-semibold">LP Burned</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#5a7a9a]">Burned</span>
              <span className="text-orange-400 font-medium">{t.lpBurnPct.toFixed(1)}%</span>
            </div>
            {t.lpBurnTxHash && (
              <div className="flex justify-between items-center">
                <span className="text-[#5a7a9a]">TX</span>
                <a href={`https://etherscan.io/tx/${t.lpBurnTxHash}`} target="_blank" rel="noopener noreferrer" className="text-[#ff00aa] hover:text-[#ff44cc] text-[11px] font-mono">{t.lpBurnTxHash.slice(0, 10)}...{t.lpBurnTxHash.slice(-6)} &rarr;</a>
              </div>
            )}
          </div>
        )}
        {isLock && (
          <div className="space-y-1.5">
            {isBurn && <div className="border-t border-[#00f0ff]/10 pt-2" />}
            <div className="flex items-center gap-2">
              <span className="text-[14px]">{"\uD83D\uDD12"}</span>
              <span className="text-cyan-400 font-semibold">LP Locked</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#5a7a9a]">Locked</span>
              <span className="text-cyan-400 font-medium">{t.lpLockPct.toFixed(1)}%</span>
            </div>
            {t.lpLocker && (
              <div className="flex justify-between">
                <span className="text-[#5a7a9a]">Locker</span>
                <span className="text-[#00f0ff]">{t.lpLocker}</span>
              </div>
            )}
            {t.lpLockUntil && (
              <div className="flex justify-between">
                <span className="text-[#5a7a9a]">Unlock</span>
                <span className="text-[#5a7a9a]">{new Date(t.lpLockUntil).toLocaleDateString()}</span>
              </div>
            )}
            {t.lpLockTxHash && (
              <div className="flex justify-between items-center">
                <span className="text-[#5a7a9a]">TX</span>
                <a href={`https://etherscan.io/tx/${t.lpLockTxHash}`} target="_blank" rel="noopener noreferrer" className="text-[#ff00aa] hover:text-[#ff44cc] text-[11px] font-mono">{t.lpLockTxHash.slice(0, 10)}...{t.lpLockTxHash.slice(-6)} &rarr;</a>
              </div>
            )}
          </div>
        )}
        {!isBurn && !isLock && <div className="text-[#5a7a9a] text-center">No LP data</div>}
      </div>
    </div>
  )
}

function LpIndicator({ t, onLpOpen }) {
  if (!t.lpBurnPct && !t.lpLockPct) return null

  const isBurn = t.lpBurnPct > 0
  const emoji = isBurn ? "\uD83D\uDD25" : "\uD83D\uDD12"
  const pct = isBurn ? t.lpBurnPct : t.lpLockPct

  return (
    <button
      onClick={(e) => { e.stopPropagation(); onLpOpen(t) }}
      className="bg-transparent border-0 p-0 cursor-pointer text-[12px] hover:scale-110 transition-transform"
      title={isBurn ? `LP ${pct.toFixed(0)}% Burned` : `LP ${pct.toFixed(0)}% Locked`}
    >
      {emoji}
    </button>
  )
}

function TokenRow({ t, onChartOpen, onLpOpen, onRefresh, refreshing, blink, chain }) {
  const addr = t.tokenAddress
  const chainSlug = chain === "SOL" ? "sol" : "eth"
  const chainDex = chain === "SOL" ? "solana" : "ethereum"
  const gmgnUrl = `https://gmgn.ai/${chainSlug}/token/${addr}`
  const dexUrl = t.dexUrl || `https://dexscreener.com/${chainDex}/${addr}`
  const score = typeof t.analysisScore === "object" ? t.analysisScore?.total : t.analysisScore
  const verdict = t.analysisVerdict
  const verdictClass = VERDICT_COLORS[verdict] || "bg-[#0d1225] text-[#5a7a9a]"

  const top10 = t.top10HolderPct
  const top10Color = top10 == null ? "text-[#2a3a5a]" : top10 > 50 ? "text-red-400" : top10 > 30 ? "text-orange-400" : "text-[#5a7a9a]"

  return (
    <tr className={`border-b border-[#00f0ff]/10 hover:bg-[#00f0ff]/5 transition-colors${blink ? " row-blink" : ""}${t.isRugged ? " bg-red-500/8" : ""}`}>
      {/* AGE */}
      <td className="px-3 py-1.5 text-[#5a7a9a] whitespace-nowrap text-[12px] align-top pt-2">{timeAgo(t.launchTimestamp || t.createdAt)}</td>

      {/* TOKEN — line 1: symbol + DEX, line 2: address */}
      <td className="px-3 py-1.5 whitespace-nowrap align-top pt-2">
        <div className="flex items-center gap-1.5">
          <button onClick={() => onChartOpen(addr, t.symbol)} className="font-semibold text-[13px] text-[#00f0ff] hover:text-[#ff00aa] transition-colors cursor-pointer bg-transparent border-0 p-0">{t.symbol || "???"}</button>
          {t.isRugged && <span className="text-[9px] font-bold px-1 py-0 rounded bg-red-500/20 text-red-400 border border-red-500/30">RUG</span>}
          <span className="text-[10px] text-[#2a3a5a]">{chain === "SOL" ? (t.dex || "pump.fun") : (DEX_SHORT[t.dex] || t.dex?.replace("_", " "))}</span>
          <button
            onClick={() => onRefresh(addr)}
            disabled={refreshing}
            className="text-[#2a3a5a] hover:text-[#00f0ff] disabled:opacity-30 transition-colors bg-transparent border-0 p-0 cursor-pointer"
            title="Refresh"
          >
            <svg width="10" height="10" viewBox="0 0 16 16" fill="currentColor" className={refreshing ? "animate-spin" : ""}>
              <path d="M8 3a5 5 0 00-4.546 2.914.5.5 0 01-.908-.418A6 6 0 0114 8a6 6 0 01-6 6 6 6 0 01-5.64-3.95.5.5 0 01.928-.372A5 5 0 108 3z"/>
              <path d="M8 1a.5.5 0 01.5.5V4a.5.5 0 01-1 0V1.5A.5.5 0 018 1z"/>
              <path d="M3 8a.5.5 0 01-.5.5H.5a.5.5 0 010-1h2A.5.5 0 013 8z"/>
            </svg>
          </button>
        </div>
        <div className="flex items-center gap-1 mt-0.5">
          <span className="text-[10px] text-[#2a3a5a] font-mono">{shortAddr(addr)}</span>
          <CopyButton text={addr} />
        </div>
        {t.pairCreatedAt && (
          <div className="text-[9px] text-red-400 mt-0.5">{timeAgo(t.pairCreatedAt)} old</div>
        )}
      </td>

      {/* SAFETY — line 1: fraction + LP emoji, line 2: check icons */}
      <td className="px-3 py-1.5 whitespace-nowrap text-center align-top pt-2">
        <div className="flex items-center justify-center gap-1.5">
          <SafetyBadge t={t} chain={chain} />
          {chain !== "SOL" && <LpIndicator t={t} onLpOpen={onLpOpen} />}
        </div>
        <div className="flex items-center justify-center gap-1 mt-0.5 text-[10px]">
          {chain === "SOL" ? (
            <>
              <Check ok={t.isMintable === false ? true : t.isMintable === true ? false : null} label="!MintAuth" />
              <Check ok={t.isFreezable === false ? true : t.isFreezable === true ? false : null} label="!FreezeAuth" />
              <Check ok={t.rugScore != null ? t.rugScore <= 500 : null} label="LowRisk" />
            </>
          ) : (
            <>
              <Check ok={t.isVerified} label="Verified" />
              <Check ok={t.isHoneypot === false ? true : t.isHoneypot === true ? false : null} label="Safe" />
              <Check ok={t.isMintable === false ? true : t.isMintable === true ? false : null} label="!Mint" />
              <Check ok={t.isRenounced} label="Ren" />
            </>
          )}
        </div>
      </td>

      {/* SCORE — line 1: verdict badge, line 2: tax */}
      <td className="px-3 py-1.5 whitespace-nowrap text-center align-top pt-2">
        {verdict ? (
          <span className={`inline-block px-1.5 py-0.5 rounded text-[11px] font-medium ${verdictClass}`}>
            {score != null ? `${score} ` : ""}{verdict}
          </span>
        ) : <span className="text-[#2a3a5a] text-[11px]">-</span>}
        <div className="mt-0.5 text-[10px]">
          {t.buyTax != null && t.sellTax != null ? (
            <span className={`${(t.buyTax > 5 || t.sellTax > 5) ? "text-red-400" : "text-[#2a3a5a]"}`}>
              {t.buyTax}/{t.sellTax}%
            </span>
          ) : <span className="text-[#2a3a5a]">-</span>}
        </div>
      </td>

      {/* MCAP — line 1: mcap, line 2: liq, line 3: growth */}
      <td className="px-3 py-1.5 whitespace-nowrap text-right align-top pt-2">
        <span className="text-[#5a7a9a] text-[12px]">{fmt(t.mcap)}</span>
        <div className="mt-0.5 text-[10px] text-[#2a3a5a]">
          {t.liquidity != null ? (
            <span>${fmt(t.liquidity)}</span>
          ) : "-"}
        </div>
        {t.growthFromDetection != null && (
          <div className={`text-[9px] mt-0.5 font-medium ${t.growthFromDetection >= 0 ? "text-green-400" : "text-red-400"}`}>
            {t.growthFromDetection >= 0 ? "+" : ""}{t.growthFromDetection >= 1000 ? fmt(t.growthFromDetection) : t.growthFromDetection.toFixed(0)}%
          </div>
        )}
      </td>

      {/* HOLDERS — line 1: count, line 2: top10% */}
      <td className="px-3 py-1.5 whitespace-nowrap text-right align-top pt-2">
        <span className="text-[#5a7a9a] text-[12px]">{fmtInt(t.holders)}</span>
        {top10 != null && (
          <div className={`mt-0.5 text-[10px] text-right ${top10Color}`} title="Top 10 holders %">
            T10: {top10.toFixed(0)}%
          </div>
        )}
      </td>

      {/* SOL: Snipers | ETH: Approvals */}
      {chain === "SOL" ? (
        <td className="px-3 py-1.5 whitespace-nowrap text-center align-top pt-2 text-[12px]">
          <span className="text-[#5a7a9a]">{t.sniperCount != null ? fmtInt(t.sniperCount) : "-"}</span>
        </td>
      ) : (
        <td className="px-3 py-1.5 whitespace-nowrap text-center align-top pt-2 text-[12px]">
          {t.approvalsTotal != null ? (
            <span title={`Total: ${t.approvalsTotal} | Last 5m: ${t.approvals5m || 0}`}>
              <span className="text-[#5a7a9a]">{fmtInt(t.approvalsTotal)}</span>
              {t.approvals5m > 0 && <span className="text-[#00f0ff] text-[10px] ml-0.5">+{t.approvals5m}</span>}
            </span>
          ) : <span className="text-[#2a3a5a]">-</span>}
        </td>
      )}

      {/* SOL: Dev% | ETH: (nothing — included in links col) */}
      {chain === "SOL" && (
        <td className="px-3 py-1.5 whitespace-nowrap text-center align-top pt-2 text-[12px]">
          {t.devHolderPct != null ? (
            <span className={t.devHolderPct > 20 ? "text-red-400" : t.devHolderPct > 10 ? "text-orange-400" : "text-[#5a7a9a]"}>
              {t.devHolderPct.toFixed(1)}%
            </span>
          ) : <span className="text-[#2a3a5a]">-</span>}
        </td>
      )}

      {/* LINKS — socials + DEX/GMGN + chain-specific */}
      <td className="px-3 py-1.5 whitespace-nowrap align-top pt-2">
        <div className="flex items-center gap-1.5">
          <SocialIcons t={t} />
          <a href={dexUrl} target="_blank" rel="noopener noreferrer" className="text-[#ff00aa] hover:text-[#ff44cc] text-[10px] font-medium">DEX</a>
          <a href={gmgnUrl} target="_blank" rel="noopener noreferrer" className="text-[#a78bfa] hover:text-[#c4b5fd] text-[10px] font-medium">GM</a>
          {chain === "SOL" ? (
            <>
              <a href={`https://solscan.io/token/${addr}`} target="_blank" rel="noopener noreferrer" className="text-[#5a7a9a] hover:text-[#00f0ff] text-[10px] font-medium">SC</a>
              {addr.endsWith("pump") && <a href={`https://pump.fun/${addr}`} target="_blank" rel="noopener noreferrer" className="text-[#00cc33] hover:text-[#33ff66] text-[10px] font-medium">PF</a>}
            </>
          ) : (
            <a href={`https://etherscan.io/token/${addr}`} target="_blank" rel="noopener noreferrer" className="text-[#5a7a9a] hover:text-[#00f0ff] text-[10px] font-medium">ES</a>
          )}
        </div>
      </td>
    </tr>
  )
}

function UpdateItem({ u, chain }) {
  const cfg = UPDATE_ICONS[u.type] || { icon: "•", color: "text-[#5a7a9a]" }
  const addr = u.tokenAddress
  const chainDex = chain === "SOL" ? "solana" : "ethereum"
  const chainSlug = chain === "SOL" ? "sol" : "eth"
  const dexUrl = `https://dexscreener.com/${chainDex}/${addr}`
  const gmgnUrl = `https://gmgn.ai/${chainSlug}/token/${addr}`
  return (
    <div className="flex items-start gap-2 px-2.5 py-2 border-b border-[#00f0ff]/10 last:border-b-0 hover:bg-[#00f0ff]/5 transition-colors">
      <span className="text-[12px] mt-0.5 shrink-0">{cfg.icon}</span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-semibold text-[#00f0ff] truncate">{u.symbol || "???"}</span>
          <CopyButton text={addr} />
          <span className="text-[10px] text-[#2a3a5a] shrink-0 ml-auto">{timeAgo(u.createdAt)}</span>
        </div>
        <div className="flex items-center gap-2 mt-0.5">
          <span className={`text-[11px] ${cfg.color}`}>{u.message}</span>
          {u.mcap != null && <span className="text-[10px] text-[#2a3a5a]">${fmt(u.mcap)}</span>}
        </div>
        <div className="flex items-center gap-2 mt-0.5">
          <a href={dexUrl} target="_blank" rel="noopener noreferrer" className="text-[#ff00aa] hover:text-[#ff44cc] text-[10px] font-medium">DEX</a>
          <a href={gmgnUrl} target="_blank" rel="noopener noreferrer" className="text-[#a78bfa] hover:text-[#c4b5fd] text-[10px] font-medium">GMGN</a>
        </div>
      </div>
    </div>
  )
}

function UpdatesPanel({ updates, loading, chain }) {
  return (
    <div className="neon-panel rounded-lg overflow-hidden flex flex-col h-full">
      <div className="bg-[#0a0e1a] px-3 py-2 border-b border-[#00f0ff]/10 flex items-center justify-between shrink-0">
        <h2 className="text-[10px] font-bold text-[#00f0ff] uppercase tracking-[0.15em] text-glow-cyan">Updates</h2>
        <span className="text-[10px] text-[#2a3a5a]">{updates.length}</span>
      </div>
      <div className="overflow-y-auto flex-1" style={{ maxHeight: "calc(100vh - 180px)" }}>
        {loading ? (
          <div className="px-3 py-4 text-center text-[#2a3a5a] text-[12px]">Loading...</div>
        ) : updates.length === 0 ? (
          <div className="px-3 py-4 text-center text-[#2a3a5a] text-[12px]">No updates yet</div>
        ) : (
          updates.map((u, i) => <UpdateItem key={`${u.tokenAddress}-${u.type}-${i}`} u={u} chain={chain} />)
        )}
      </div>
    </div>
  )
}

const TWEET_TYPE_LABELS = {
  tweet: "",
  retweet: "RT",
  quote: "QT",
  reply: "Reply",
}

function TweetItem({ t }) {
  const typeLabel = TWEET_TYPE_LABELS[t.type] || t.type
  const tweetUrl = `https://x.com/${t.authorUsername}/status/${t.tweetId}`
  const profileUrl = `https://x.com/${t.authorUsername}`
  const eng = t.engagement || {}
  const photos = (t.media || []).filter(m => m.type === "photo")
  const video = (t.media || []).find(m => m.type === "video" || m.type === "gif")

  return (
    <a href={tweetUrl} target="_blank" rel="noopener noreferrer" className="block px-2.5 py-2.5 border-b border-[#00f0ff]/10 last:border-b-0 hover:bg-[#00f0ff]/5 transition-colors group">
      {/* Header */}
      <div className="flex items-center gap-1.5 mb-1">
        <span className="text-[11px] font-semibold text-[#00f0ff] group-hover:text-[#00f0ff] transition-colors truncate">
          @{t.authorUsername}
        </span>
        {typeLabel && (
          <span className={`text-[9px] px-1 py-0 rounded font-medium ${
            t.type === "retweet" ? "bg-[#00f0ff]/8 text-[#00f0ff]" :
            t.type === "reply" ? "bg-[#00aaff]/10 text-[#00aaff]" :
            t.type === "quote" ? "bg-[#ffb000]/10 text-[#ff00aa]" :
            "bg-[#0d1225] text-[#2a3a5a]"
          }`}>{typeLabel}</span>
        )}
        <span className="text-[10px] text-[#2a3a5a] shrink-0 ml-auto">{timeAgo(t.tweetCreatedAt || t.createdAt)}</span>
      </div>

      {/* Content */}
      <p className="text-[11px] text-[#5a7a9a] group-hover:text-[#b0e0ff] transition-colors leading-relaxed break-words mb-1" style={{ display: "-webkit-box", WebkitLineClamp: 4, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
        {t.content}
      </p>

      {/* Media: photos grid */}
      {photos.length > 0 && (
        <div className={`mt-1.5 mb-1 gap-1 rounded-md overflow-hidden ${photos.length === 1 ? "flex" : "grid grid-cols-2"}`}>
          {photos.slice(0, 4).map((m, i) => (
            <img
              key={i}
              src={m.thumbnailUrl || m.url}
              alt=""
              className={`w-full object-cover rounded-sm bg-[#0a0e1a] ${photos.length === 1 ? "max-h-[140px]" : "h-[70px]"}`}
              loading="lazy"
            />
          ))}
        </div>
      )}

      {/* Video thumbnail */}
      {!photos.length && video && (
        <div className="mt-1.5 mb-1 relative rounded-md overflow-hidden">
          <img src={video.thumbnailUrl || video.url} alt="" className="w-full max-h-[140px] object-cover bg-[#0a0e1a] rounded-sm" loading="lazy" />
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="bg-black/60 rounded-full w-7 h-7 flex items-center justify-center text-white text-[12px]">&#9654;</span>
          </div>
        </div>
      )}

      {/* Engagement */}
      {(eng.likes > 0 || eng.retweets > 0 || eng.views > 0 || eng.replies > 0) && (
        <div className="flex items-center gap-3 mt-1 text-[10px] text-[#2a3a5a]">
          {eng.views > 0 && <span title="Views">{fmtInt(eng.views)} views</span>}
          {eng.replies > 0 && <span title="Replies">&#128172; {fmtInt(eng.replies)}</span>}
          {eng.retweets > 0 && <span title="Retweets">&#8635; {fmtInt(eng.retweets)}</span>}
          {eng.likes > 0 && <span title="Likes">&#9825; {fmtInt(eng.likes)}</span>}
        </div>
      )}
    </a>
  )
}

function TweetFeedPanel({ tweets, loading }) {
  return (
    <div className="neon-panel rounded-lg overflow-hidden flex flex-col h-full neon-glow">
      <div className="bg-[#0a0e1a] px-3 py-2 border-b border-[#00f0ff]/10 flex items-center justify-between shrink-0">
        <h2 className="text-[10px] font-bold text-[#ff00aa] uppercase tracking-[0.15em] text-glow-magenta">Intel Feed</h2>
        <span className="text-[10px] text-[#2a3a5a]">{tweets.length}</span>
      </div>
      <div className="overflow-y-auto flex-1" style={{ maxHeight: "calc(100vh - 180px)" }}>
        {loading ? (
          <div className="px-3 py-4 text-center text-[#2a3a5a] text-[12px]">Loading...</div>
        ) : tweets.length === 0 ? (
          <div className="px-3 py-4 text-center text-[#2a3a5a] text-[12px]">No tweets yet</div>
        ) : (
          tweets.map((t, i) => <TweetItem key={t.tweetId || i} t={t} />)
        )}
      </div>
    </div>
  )
}

const DEFAULT_FILTERS = {
  dex: [],
  checks: [],
  taxMin: "",
  taxMax: "",
  minScore: "",
  mcapMin: "",
  mcapMax: "",
  liqMin: "",
  liqMax: "",
  holdersMin: "",
  holdersMax: "",
  top10Min: "",
  top10Max: "",
  lp: [],
  socials: [],
  approvalsMin: "",
  approvalsMax: "",
  snipersMin: "",
  snipersMax: "",
  devPctMin: "",
  devPctMax: "",
  hideRugged: true,
}

function applyFilters(launches, filters) {
  return launches.filter(t => {
    if (filters.dex.length > 0 && !filters.dex.some(v => t.dex?.includes(v))) return false

    for (const c of filters.checks) {
      if (c === "verified" && t.isVerified !== true) return false
      if (c === "safe" && t.isHoneypot !== false) return false
      if (c === "notMint" && t.isMintable !== false) return false
      if (c === "renounced" && t.isRenounced !== true) return false
      if (c === "notFreeze" && t.isFreezable !== false) return false
    }

    // Tax: max of buyTax/sellTax checked against range
    const tax = Math.max(t.buyTax ?? 0, t.sellTax ?? 0)
    if (filters.taxMin !== "") { const v = parseFloat(filters.taxMin); if (!isNaN(v) && tax < v) return false }
    if (filters.taxMax !== "") { const v = parseFloat(filters.taxMax); if (!isNaN(v) && tax > v) return false }

    if (filters.minScore !== "") {
      const v = parseFloat(filters.minScore)
      const score = typeof t.analysisScore === "object" ? t.analysisScore?.total : t.analysisScore
      if (!isNaN(v) && (score == null || score < v)) return false
    }

    if (filters.mcapMin !== "") { const v = parseFloat(filters.mcapMin); if (!isNaN(v) && (t.mcap == null || t.mcap < v)) return false }
    if (filters.mcapMax !== "") { const v = parseFloat(filters.mcapMax); if (!isNaN(v) && (t.mcap == null || t.mcap > v)) return false }

    if (filters.liqMin !== "") { const v = parseFloat(filters.liqMin); if (!isNaN(v) && (t.liquidity == null || t.liquidity < v)) return false }
    if (filters.liqMax !== "") { const v = parseFloat(filters.liqMax); if (!isNaN(v) && (t.liquidity == null || t.liquidity > v)) return false }

    if (filters.holdersMin !== "") { const v = parseFloat(filters.holdersMin); if (!isNaN(v) && (t.holders == null || t.holders < v)) return false }
    if (filters.holdersMax !== "") { const v = parseFloat(filters.holdersMax); if (!isNaN(v) && (t.holders == null || t.holders > v)) return false }

    if (filters.top10Min !== "") { const v = parseFloat(filters.top10Min); if (!isNaN(v) && (t.top10HolderPct == null || t.top10HolderPct < v)) return false }
    if (filters.top10Max !== "") { const v = parseFloat(filters.top10Max); if (!isNaN(v) && (t.top10HolderPct == null || t.top10HolderPct > v)) return false }

    if (filters.lp.length > 0) {
      const match = filters.lp.some(l =>
        (l === "burned" && t.lpBurnPct > 0) || (l === "locked" && t.lpLockPct > 0)
      )
      if (!match) return false
    }

    for (const s of filters.socials) {
      if (s === "twitter" && !t.twitterUrl) return false
      if (s === "website" && !t.websiteUrl) return false
      if (s === "telegram" && !t.telegramUrl) return false
    }

    if (filters.approvalsMin !== "") { const v = parseFloat(filters.approvalsMin); if (!isNaN(v) && (t.approvalsTotal == null || t.approvalsTotal < v)) return false }
    if (filters.approvalsMax !== "") { const v = parseFloat(filters.approvalsMax); if (!isNaN(v) && (t.approvalsTotal == null || t.approvalsTotal > v)) return false }

    if (filters.snipersMin !== "") { const v = parseFloat(filters.snipersMin); if (!isNaN(v) && (t.sniperCount == null || t.sniperCount < v)) return false }
    if (filters.snipersMax !== "") { const v = parseFloat(filters.snipersMax); if (!isNaN(v) && (t.sniperCount == null || t.sniperCount > v)) return false }

    if (filters.devPctMin !== "") { const v = parseFloat(filters.devPctMin); if (!isNaN(v) && (t.devHolderPct == null || t.devHolderPct < v)) return false }
    if (filters.devPctMax !== "") { const v = parseFloat(filters.devPctMax); if (!isNaN(v) && (t.devHolderPct == null || t.devHolderPct > v)) return false }

    if (filters.hideRugged && t.isRugged) return false

    return true
  })
}

function activeFilterCount(filters) {
  let c = 0
  if (filters.dex.length) c++
  if (filters.checks.length) c++
  if (filters.taxMin !== "" || filters.taxMax !== "") c++
  if (filters.minScore !== "") c++
  if (filters.mcapMin !== "" || filters.mcapMax !== "") c++
  if (filters.liqMin !== "" || filters.liqMax !== "") c++
  if (filters.holdersMin !== "" || filters.holdersMax !== "") c++
  if (filters.top10Min !== "" || filters.top10Max !== "") c++
  if (filters.lp.length) c++
  if (filters.socials.length) c++
  if (filters.approvalsMin !== "" || filters.approvalsMax !== "") c++
  if (filters.snipersMin !== "" || filters.snipersMax !== "") c++
  if (filters.devPctMin !== "" || filters.devPctMax !== "") c++
  if (filters.hideRugged) c++
  return c
}

function TogglePill({ label, active, onClick }) {
  return (
    <button
      onClick={onClick}
      className={`text-[10px] px-1.5 py-0.5 rounded transition-colors ${
        active ? "bg-[#00f0ff]/10 text-[#00f0ff]" : "bg-[#0d1225] text-[#2a3a5a] hover:text-[#5a7a9a]"
      }`}
    >
      {label}
    </button>
  )
}

function NumInput({ value, onChange, placeholder, className = "w-14" }) {
  return (
    <input
      type="number"
      value={value}
      onChange={e => onChange(e.target.value)}
      placeholder={placeholder}
      className={`${className} text-[11px] rounded px-1.5 py-0.5 neon-input focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none`}
    />
  )
}

function FilterBar({ filters, setFilters, chain }) {
  const toggleArray = (key, val) => {
    setFilters(prev => ({
      ...prev,
      [key]: prev[key].includes(val) ? prev[key].filter(v => v !== val) : [...prev[key], val]
    }))
  }
  const setVal = (key, val) => setFilters(prev => ({ ...prev, [key]: val }))

  return (
    <div className="neon-panel neon-fadein flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2 rounded-lg mb-3 text-[11px]">
      {/* DEX — ETH only */}
      {chain !== "SOL" && (
        <div className="flex items-center gap-1">
          <span className="text-[#2a3a5a] mr-0.5">DEX</span>
          {["v2", "v3", "v4"].map(v => (
            <TogglePill key={v} label={v.toUpperCase()} active={filters.dex.includes(v)} onClick={() => toggleArray("dex", v)} />
          ))}
        </div>
      )}

      {/* Checks */}
      <div className="flex items-center gap-1">
        <span className="text-[#2a3a5a] mr-0.5">Checks</span>
        {chain === "SOL" ? (
          [["notMint","!Mint"],["notFreeze","!Freeze"]].map(([k,l]) => (
            <TogglePill key={k} label={l} active={filters.checks.includes(k)} onClick={() => toggleArray("checks", k)} />
          ))
        ) : (
          [["verified","Ver"],["safe","Safe"],["notMint","!Mint"],["renounced","Ren"]].map(([k,l]) => (
            <TogglePill key={k} label={l} active={filters.checks.includes(k)} onClick={() => toggleArray("checks", k)} />
          ))
        )}
      </div>

      {/* Tax — ETH only */}
      {chain !== "SOL" && (
        <div className="flex items-center gap-1">
          <span className="text-[#2a3a5a]">Tax%</span>
          <NumInput value={filters.taxMin} onChange={v => setVal("taxMin", v)} placeholder="min" />
          <span className="text-[#2a3a5a]">-</span>
          <NumInput value={filters.taxMax} onChange={v => setVal("taxMax", v)} placeholder="max" />
        </div>
      )}

      {/* Score */}
      <div className="flex items-center gap-1">
        <span className="text-[#2a3a5a]">Score≥</span>
        <NumInput value={filters.minScore} onChange={v => setVal("minScore", v)} placeholder="0" />
      </div>

      {/* MCap range */}
      <div className="flex items-center gap-1">
        <span className="text-[#2a3a5a]">MCap</span>
        <NumInput value={filters.mcapMin} onChange={v => setVal("mcapMin", v)} placeholder="min" />
        <span className="text-[#2a3a5a]">-</span>
        <NumInput value={filters.mcapMax} onChange={v => setVal("mcapMax", v)} placeholder="max" />
      </div>

      {/* Liq */}
      <div className="flex items-center gap-1">
        <span className="text-[#2a3a5a]">Liq</span>
        <NumInput value={filters.liqMin} onChange={v => setVal("liqMin", v)} placeholder="min" />
        <span className="text-[#2a3a5a]">-</span>
        <NumInput value={filters.liqMax} onChange={v => setVal("liqMax", v)} placeholder="max" />
      </div>

      {/* Holders */}
      <div className="flex items-center gap-1">
        <span className="text-[#2a3a5a]">Holders</span>
        <NumInput value={filters.holdersMin} onChange={v => setVal("holdersMin", v)} placeholder="min" />
        <span className="text-[#2a3a5a]">-</span>
        <NumInput value={filters.holdersMax} onChange={v => setVal("holdersMax", v)} placeholder="max" />
      </div>

      {/* Top10 */}
      <div className="flex items-center gap-1">
        <span className="text-[#2a3a5a]">Top10%</span>
        <NumInput value={filters.top10Min} onChange={v => setVal("top10Min", v)} placeholder="min" />
        <span className="text-[#2a3a5a]">-</span>
        <NumInput value={filters.top10Max} onChange={v => setVal("top10Max", v)} placeholder="max" />
      </div>

      {/* LP — ETH only */}
      {chain !== "SOL" && (
        <div className="flex items-center gap-1">
          <span className="text-[#2a3a5a] mr-0.5">LP</span>
          <TogglePill label="B" active={filters.lp.includes("burned")} onClick={() => toggleArray("lp", "burned")} />
          <TogglePill label="L" active={filters.lp.includes("locked")} onClick={() => toggleArray("lp", "locked")} />
        </div>
      )}

      {/* Approvals — ETH only */}
      {chain !== "SOL" && (
        <div className="flex items-center gap-1">
          <span className="text-[#2a3a5a]">AP</span>
          <NumInput value={filters.approvalsMin} onChange={v => setVal("approvalsMin", v)} placeholder="min" />
          <span className="text-[#2a3a5a]">-</span>
          <NumInput value={filters.approvalsMax} onChange={v => setVal("approvalsMax", v)} placeholder="max" />
        </div>
      )}

      {/* Snipers — SOL only */}
      {chain === "SOL" && (
        <div className="flex items-center gap-1">
          <span className="text-[#2a3a5a]">Snipers</span>
          <NumInput value={filters.snipersMin} onChange={v => setVal("snipersMin", v)} placeholder="min" />
          <span className="text-[#2a3a5a]">-</span>
          <NumInput value={filters.snipersMax} onChange={v => setVal("snipersMax", v)} placeholder="max" />
        </div>
      )}

      {/* Dev% — SOL only */}
      {chain === "SOL" && (
        <div className="flex items-center gap-1">
          <span className="text-[#2a3a5a]">Dev%</span>
          <NumInput value={filters.devPctMin} onChange={v => setVal("devPctMin", v)} placeholder="min" />
          <span className="text-[#2a3a5a]">-</span>
          <NumInput value={filters.devPctMax} onChange={v => setVal("devPctMax", v)} placeholder="max" />
        </div>
      )}

      {/* Socials */}
      <div className="flex items-center gap-1">
        <span className="text-[#2a3a5a] mr-0.5">Socials</span>
        <TogglePill label="X" active={filters.socials.includes("twitter")} onClick={() => toggleArray("socials", "twitter")} />
        <TogglePill label="W" active={filters.socials.includes("website")} onClick={() => toggleArray("socials", "website")} />
        <TogglePill label="T" active={filters.socials.includes("telegram")} onClick={() => toggleArray("socials", "telegram")} />
      </div>

      {/* Rug */}
      <div className="flex items-center gap-1">
        <TogglePill label="Hide Rugged" active={filters.hideRugged} onClick={() => setVal("hideRugged", !filters.hideRugged)} />
      </div>

      {/* Clear */}
      <button
        onClick={() => setFilters(DEFAULT_FILTERS)}
        className="text-[10px] px-1.5 py-0.5 rounded bg-[#0d1225] text-[#2a3a5a] hover:text-[#00f0ff] transition-colors"
      >
        Clear
      </button>
    </div>
  )
}

const PAGE_SIZE = 100

export default function EthDegenPage() {
  const [chain, setChain] = useState("ETH")
  const apiBase = chain === "SOL" ? "/api/sol-degen" : "/api/eth-degen"
  const [launches, setLaunches] = useState([])
  const [updates, setUpdates] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(true)
  const [lastUpdate, setLastUpdate] = useState(null)
  const [tweetFeed, setTweetFeed] = useState([])
  const [charts, setCharts] = useState([]) // [{ id, tokenAddress, symbol, z }]
  const [refreshingAddrs, setRefreshingAddrs] = useState(new Set())
  const [filters, setFilters] = useState(DEFAULT_FILTERS)
  const [showFilters, setShowFilters] = useState(false)
  const [theme, setTheme] = useState("dark")
  const [search, setSearch] = useState("")
  const [blinkAddrs, setBlinkAddrs] = useState(new Set())
  const [lpPopup, setLpPopup] = useState(null) // token object or null
  const prevLaunchRef = useRef(null)

  // Reset state when chain changes
  const switchChain = useCallback((newChain) => {
    if (newChain === chain) return
    setChain(newChain)
    setLaunches([])
    setUpdates([])
    setLoading(true)
    setHasMore(true)
    setLoadingMore(false)
    setSearch("")
    setFilters(DEFAULT_FILTERS)
    setCharts([])
    setLpPopup(null)
    prevLaunchRef.current = null
    olderRef.current = []
  }, [chain])

  useEffect(() => {
    const saved = localStorage.getItem("eth-degen-theme")
    if (saved === "light") setTheme("light")
  }, [])

  const toggleTheme = () => {
    setTheme(prev => {
      const next = prev === "dark" ? "light" : "dark"
      localStorage.setItem("eth-degen-theme", next)
      return next
    })
  }
  const nextZ = useRef(10000)
  const olderRef = useRef([])
  const filtered = useMemo(() => {
    let result = applyFilters(launches, filters)
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      result = result.filter(t =>
        (t.symbol || "").toLowerCase().includes(q) ||
        (t.name || "").toLowerCase().includes(q) ||
        (t.tokenAddress || "").toLowerCase().includes(q)
      )
    }
    return result
  }, [launches, filters, search])
  const filterCount = activeFilterCount(filters)

  const refreshToken = useCallback(async (addr) => {
    setRefreshingAddrs(prev => new Set(prev).add(addr))
    try {
      const res = await fetch(`${apiBase}/refresh/${addr}`, { method: "POST" })
      if (res.ok) {
        const updated = await res.json()
        setLaunches(prev => prev.map(t => t.tokenAddress === addr ? { ...t, ...updated } : t))
      }
    } catch {}
    setRefreshingAddrs(prev => { const s = new Set(prev); s.delete(addr); return s })
  }, [apiBase])

  const fetchLatest = useCallback(async () => {
    try {
      const [launchRes, updateRes, feedRes] = await Promise.all([
        fetch(`${apiBase}/launches?limit=${PAGE_SIZE}&offset=0`),
        fetch(`${apiBase}/updates?limit=50`),
        fetch(`${apiBase}/feed`),
      ])
      if (launchRes.ok) {
        const data = await launchRes.json()
        const olderAddrs = new Set(data.map(t => t.tokenAddress))
        const kept = olderRef.current.filter(t => !olderAddrs.has(t.tokenAddress))
        // Detect updated rows for blink
        if (prevLaunchRef.current) {
          const prevMap = new Map(prevLaunchRef.current.map(t => [t.tokenAddress, t]))
          const changed = new Set()
          for (const t of data) {
            const prev = prevMap.get(t.tokenAddress)
            if (!prev) { changed.add(t.tokenAddress); continue }
            if (prev.mcap !== t.mcap || prev.holders !== t.holders || prev.liquidity !== t.liquidity ||
                prev.isVerified !== t.isVerified || prev.isRenounced !== t.isRenounced ||
                prev.lpBurnPct !== t.lpBurnPct || prev.lpLockPct !== t.lpLockPct) {
              changed.add(t.tokenAddress)
            }
          }
          if (changed.size > 0) {
            setBlinkAddrs(changed)
            setTimeout(() => setBlinkAddrs(new Set()), 1500)
          }
        }
        prevLaunchRef.current = data
        setLaunches([...data, ...kept])
      }
      if (updateRes.ok) {
        const data = await updateRes.json()
        setUpdates(data)
      }
      if (feedRes.ok) {
        const data = await feedRes.json()
        if (Array.isArray(data)) setTweetFeed(data)
      }
      setLastUpdate(new Date())
    } catch {}
    setLoading(false)
  }, [apiBase])

  const loadOlder = useCallback(async () => {
    if (loadingMore || !hasMore) return
    setLoadingMore(true)
    try {
      const offset = launches.length
      const res = await fetch(`${apiBase}/launches?limit=${PAGE_SIZE}&offset=${offset}`)
      if (res.ok) {
        const data = await res.json()
        if (data.length < PAGE_SIZE) setHasMore(false)
        if (data.length > 0) {
          olderRef.current = [...olderRef.current, ...data]
          setLaunches(prev => [...prev, ...data])
        }
      }
    } catch {}
    setLoadingMore(false)
  }, [launches.length, loadingMore, hasMore, apiBase])

  useEffect(() => {
    fetchLatest()
    const iv = setInterval(fetchLatest, 10000)
    return () => clearInterval(iv)
  }, [fetchLatest])

  // SSE for live updates — reconnect on chain change
  useEffect(() => {
    const es = new EventSource(`${apiBase}/updates/stream`)
    es.onmessage = (e) => {
      try {
        const update = JSON.parse(e.data)
        setUpdates(prev => [update, ...prev].slice(0, 200))
      } catch {}
    }
    return () => es.close()
  }, [apiBase])

  return (
    <div className={`min-h-screen neon-root ${theme === "light" ? "light-mode" : ""}`}>
      <NeonStyles />
      <div className="neon-scanline" />
      <div className="max-w-[1920px] mx-auto px-4 py-4 relative z-10">
        {/* Header */}
        <div className="neon-header flex items-center justify-between mb-4 px-4 py-2.5 rounded">
          <div className="flex items-center gap-3">
            <Link href="/" className="text-[#5a7a9a] hover:text-[#00f0ff] transition-colors">
              <ArrowLeft size={18} />
            </Link>
            <div className="flex items-center gap-1 mr-1">
              {["ETH", "SOL"].map(c => (
                <button
                  key={c}
                  onClick={() => switchChain(c)}
                  className={`text-[10px] px-2 py-0.5 rounded font-bold tracking-wider transition-colors ${
                    chain === c
                      ? "bg-[#00f0ff]/15 text-[#00f0ff] border border-[#00f0ff]/40"
                      : "bg-[#0d1225] text-[#2a3a5a] border border-transparent hover:text-[#5a7a9a]"
                  }`}
                >{c}</button>
              ))}
            </div>
            <h1 className="text-sm font-black text-[#00f0ff] tracking-[0.2em] uppercase glitch-text text-glow-cyan">{chain} Degen Monitor</h1>
            <span className="text-[10px] text-[#2a3a5a] tracking-wider">
              {filterCount > 0 ? `${filtered.length} / ${launches.length}` : launches.length} tokens
            </span>
            <button
              onClick={() => setShowFilters(v => !v)}
              className={`text-[10px] px-2 py-0.5 rounded border tracking-wider uppercase transition-colors ${
                showFilters || filterCount > 0
                  ? "border-[#00f0ff]/40 bg-[#00f0ff]/8 text-[#00f0ff]"
                  : "border-[#00f0ff]/10 text-[#2a3a5a] hover:text-[#5a7a9a]"
              }`}
            >
              Filters{filterCount > 0 && <span className="ml-1 px-1 rounded-full bg-[#00f0ff]/15 text-[#00f0ff] text-[10px]">{filterCount}</span>}
            </button>
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search name / symbol / address..."
              className="w-48 text-[11px] rounded px-2 py-0.5 neon-input focus:outline-none"
              style={{ background: "rgba(6,8,15,0.8)", border: "1px solid rgba(0,240,255,0.15)", color: "#00f0ff", fontFamily: "'Share Tech Mono', monospace" }}
            />
          </div>
          <div className="flex items-center gap-3 text-[10px] text-[#2a3a5a] tracking-wider">
            {lastUpdate && <span>UPD {timeAgo(lastUpdate)}</span>}
            <button
              onClick={toggleTheme}
              className="px-2 py-0.5 rounded border border-[#00f0ff]/15 hover:border-[#00f0ff]/40 text-[#5a7a9a] hover:text-[#00f0ff] transition-colors text-[10px] tracking-wider uppercase"
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            >
              {theme === "dark" ? "LIGHT" : "DARK"}
            </button>
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#00f0ff] neon-live-dot" />
              <span className="text-[#00f0ff] text-[9px] font-bold tracking-[0.15em]">LIVE</span>
            </span>
          </div>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap gap-x-4 gap-y-1 mb-3 text-[10px] text-[#2a3a5a] tracking-wide">
          {chain === "SOL" ? (
            <>
              <span>Safety: <span className="text-emerald-400">3/3</span> <span className="text-[#00f0ff]">2/3</span> <span className="text-amber-400">1/3</span> (!MintAuth·!FreezeAuth·LowRisk)</span>
              <span>Snipers = early buyers</span>
              <span>Dev% = dev wallet holding</span>
            </>
          ) : (
            <>
              <span>Safety: <span className="text-emerald-400">4/4</span> <span className="text-[#00f0ff]">3/4</span> <span className="text-amber-400">2/4</span> <span className="text-red-400">1/4</span> (Verified·Safe·!Mint·Renounced)</span>
              <span>LP: 🔥=Burned 🔒=Locked (click for details)</span>
              <span>T10=Top10 holders %</span>
            </>
          )}
        </div>

        {/* Filter bar */}
        {showFilters && <FilterBar filters={filters} setFilters={setFilters} chain={chain} />}

        {/* Main layout: feed | table | updates — all same height */}
        <div className="flex gap-4" style={{ height: "calc(100vh - 160px)" }}>
          {/* Left sidebar: Tweet Feed */}
          <div className="w-[300px] shrink-0 hidden xl:block h-full">
            <TweetFeedPanel tweets={tweetFeed} loading={loading} />
          </div>

          {/* Table */}
          <div className="flex-1 min-w-0 neon-panel rounded-lg neon-glow h-full">
            <div className="h-full overflow-y-auto overflow-x-auto">
              <table className="w-full neon-table">
                <thead>
                  <tr className="bg-[#0a0e1a] text-[11px] text-[#5a7a9a] uppercase tracking-wider">
                    <th className="px-3 py-2 text-left font-medium">Age</th>
                    <th className="px-3 py-2 text-left font-medium">Token</th>
                    <th className="px-3 py-2 text-center font-medium">Safety</th>
                    <th className="px-3 py-2 text-center font-medium">Score</th>
                    <th className="px-3 py-2 text-right font-medium">MCap</th>
                    <th className="px-3 py-2 text-right font-medium">Holders</th>
                    {chain === "SOL" ? (
                      <>
                        <th className="px-3 py-2 text-center font-medium">Snipers</th>
                        <th className="px-3 py-2 text-center font-medium">Dev%</th>
                      </>
                    ) : (
                      <th className="px-3 py-2 text-center font-medium">AP</th>
                    )}
                    <th className="px-3 py-2 text-left font-medium">Links</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={chain === "SOL" ? 9 : 8} className="px-3 py-8 text-center text-[#2a3a5a]">Loading...</td></tr>
                  ) : filtered.length === 0 ? (
                    <tr><td colSpan={chain === "SOL" ? 9 : 8} className="px-3 py-8 text-center text-[#2a3a5a]">{launches.length === 0 ? "No launches yet" : "No tokens match filters"}</td></tr>
                  ) : (
                    filtered.map((t, i) => <TokenRow key={t.tokenAddress || i} t={t} chain={chain} blink={blinkAddrs.has(t.tokenAddress)} refreshing={refreshingAddrs.has(t.tokenAddress)} onRefresh={refreshToken} onLpOpen={(token) => setLpPopup(token)} onChartOpen={(addr, sym) => {
                      const z = nextZ.current++
                      setCharts(prev => [...prev, { id: `${addr}-${Date.now()}`, tokenAddress: addr, symbol: sym, z }])
                    }} />)
                  )}
                </tbody>
              </table>
              {/* Load older */}
              {!loading && launches.length > 0 && hasMore && (
                <div className="py-3 text-center">
                  <button
                    onClick={loadOlder}
                    disabled={loadingMore}
                    className="px-5 py-1.5 text-[11px] font-bold tracking-wider uppercase text-[#5a7a9a] border border-[#00f0ff]/15 rounded-md hover:border-[#00f0ff]/50 hover:text-[#00f0ff] hover:shadow-[0_0_15px_rgba(0,240,255,0.2)] transition-all disabled:opacity-50"
                  >
                    {loadingMore ? "Loading..." : "Load Older"}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right sidebar: Updates */}
          <div className="w-[280px] shrink-0 hidden lg:block h-full">
            <UpdatesPanel updates={updates} loading={loading} chain={chain} />
          </div>
        </div>

        {/* Chart popups */}
        {charts.map((c) => (
          <ChartPopup
            key={c.id}
            tokenAddress={c.tokenAddress}
            symbol={c.symbol}
            zIndex={c.z}
            theme={theme}
            chain={chain}
            onClose={() => setCharts(prev => prev.filter(p => p.id !== c.id))}
            onFocus={() => { const z = nextZ.current++; setCharts(prev => prev.map(p => p.id === c.id ? { ...p, z } : p)) }}
          />
        ))}
        {/* LP popup */}
        {lpPopup && <LpPopup t={lpPopup} onClose={() => setLpPopup(null)} />}
      </div>
    </div>
  )
}
