"use client"

import { useState } from "react"
import Link from "next/link"
import { ChevronDown, ArrowLeft } from "lucide-react"
import { SentinelCTLogo } from "@/components/sentinel-logo"

const faqData = [
  {
    category: "General",
    questions: [
      {
        q: "What is SentinelCT?",
        a: <>SentinelCT is a real-time Twitter/X data API with built-in crypto intelligence. We provide user profiles, tweets, search, trends, and real-time monitoring with automatic contract detection and DexScreener enrichment. See the full <a href="/docs" className="text-[#22d3ee] hover:underline">API documentation</a> for all 18+ endpoints.</>,
      },
      {
        q: "How is this different from Twitter's official API?",
        a: <>We&apos;re faster, more affordable, and include crypto-specific features like contract detection and DexScreener data that Twitter&apos;s API doesn&apos;t offer. No OAuth complexity — just an API key. Read our <Link href="/blog" className="text-[#22d3ee] hover:underline">blog</Link> for detailed comparisons.</>,
      },
    ],
  },
  {
    category: "Pricing & Credits",
    questions: [
      {
        q: "How does the credit system work?",
        a: "You buy credit packs with crypto. Each API call costs credits based on the data returned — 15 credits per tweet, 18 per profile. Credits never expire.",
      },
      {
        q: "What payment methods do you accept?",
        a: "Crypto only — ETH, USDC (Ethereum/Base), SOL, USDC (Solana), BNB, and AVAX.",
      },
      {
        q: "What happens if I overpay?",
        a: "You receive proportional bonus credits automatically.",
      },
      {
        q: "What happens if I underpay?",
        a: "Your payment won't be processed. Send the remaining amount to the same address within 30 minutes to complete it.",
      },
      {
        q: "Do you offer refunds?",
        a: "All sales are final. Credits never expire, so there's no risk of losing your purchase.",
      },
    ],
  },
  {
    category: "API Usage",
    questions: [
      {
        q: "What's the rate limit?",
        a: "Rate limits scale with your lifetime spending \u2014 from 30 req/min (free) up to 2,000 req/min ($2,500+ spent). Check your dashboard for your current limit.",
      },
      {
        q: "How long is data cached?",
        a: "Tweet data is available for 24 hours. User profiles are cached for 5 minutes. Cache responses on your end for persistent storage.",
      },
      {
        q: "What is the cursor parameter?",
        a: "Cursor is for pagination. When a response includes a cursor value, pass it as &cursor=VALUE in your next request to get the next page of results.",
      },
    ],
  },
  {
    category: "Crypto Intelligence",
    questions: [
      {
        q: "How does contract detection work?",
        a: <>We automatically scan tweet text and URLs for Ethereum, Solana, and Base contract addresses. Detected contracts are enriched with DexScreener data (token name, price, liquidity, market cap). See the <a href="/docs" className="text-[#22d3ee] hover:underline">API docs</a> for response format details.</>,
      },
      {
        q: "Is OCR available on all endpoints?",
        a: "Image OCR for contract detection is exclusive to WebSocket streaming. REST endpoints detect contracts from text and URLs only.",
      },
    ],
  },
  {
    category: "Streaming",
    questions: [
      {
        q: "How does WebSocket streaming work?",
        a: <>Connect to wss://sentinel-ct.fun/v1/stream with your API key, subscribe to usernames, keywords, or contracts, and receive tweets in real-time as they happen. Full streaming guide in the <a href="/docs" className="text-[#22d3ee] hover:underline">API documentation</a>.</>,
      },
      {
        q: "How much does streaming cost?",
        a: "15 credits per tweet pushed to your stream. Same as REST API pricing.",
      },
    ],
  },
  {
    category: "Account",
    questions: [
      {
        q: "Can I regenerate my API key?",
        a: "Yes, from your dashboard. Warning: your old key stops working immediately.",
      },
      {
        q: "How do I contact support?",
        a: <>Open a ticket from your dashboard under Support, or email <a href="mailto:support.sentinelct@gmail.com" className="text-[#22d3ee] hover:underline">support.sentinelct@gmail.com</a>. Join our <a href="https://t.me/sentinelct" target="_blank" rel="noopener noreferrer" className="text-[#22d3ee] hover:underline">Telegram community</a> for updates and discussion.</>,
      },
    ],
  },
]

function AccordionItem({ question, answer }) {
  const [open, setOpen] = useState(false)

  return (
    <div className="border-b border-[#30363d] last:border-b-0">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between py-4 px-1 text-left group"
      >
        <span className="text-sm font-medium text-[#e6edf3] group-hover:text-[#22d3ee] transition-colors pr-4">
          {question}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-[#8b949e] shrink-0 transition-transform duration-200 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>
      {open && (
        <div className="pb-4 px-1">
          <p className="text-sm text-[#8b949e] leading-relaxed">{answer}</p>
        </div>
      )}
    </div>
  )
}

export default function FAQPage() {
  return (
    <div className="min-h-screen bg-[#0d1117]">
      {/* Header */}
      <div className="border-b border-[#30363d] bg-[#0d1117]">
        <div className="max-w-3xl mx-auto px-4 py-6 flex items-center gap-4">
          <Link
            href="/"
            className="flex items-center gap-1.5 text-sm text-[#8b949e] hover:text-[#e6edf3] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </Link>
          <div className="h-4 w-px bg-[#30363d]" />
          <Link href="/"><SentinelCTLogo className="h-7" /></Link>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 py-12">
        <h1 className="text-3xl font-bold text-white mb-2">Frequently Asked Questions</h1>
        <p className="text-[#8b949e] mb-10">
          Everything you need to know about SentinelCT.
        </p>

        <div className="space-y-8">
          {faqData.map((section) => (
            <div key={section.category}>
              <h2 className="text-xs font-semibold text-[#22d3ee] uppercase tracking-wider mb-3 px-1">
                {section.category}
              </h2>
              <div className="rounded-xl border border-[#30363d] bg-[#161b22] px-5">
                {section.questions.map((item) => (
                  <AccordionItem
                    key={item.q}
                    question={item.q}
                    answer={item.a}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-12 text-center">
          <p className="text-sm text-[#8b949e]">
            Still have questions?{" "}
            <Link href="/dashboard/support" className="text-[#22d3ee] hover:underline">
              Open a support ticket
            </Link>{" "}
            or email{" "}
            <a
              href="mailto:support.sentinelct@gmail.com"
              className="text-[#22d3ee] hover:underline"
            >
              support.sentinelct@gmail.com
            </a>
          </p>
        </div>
      </div>

      <footer className="border-t border-[#30363d]/50 bg-[#0d1117]">
        <div className="max-w-3xl mx-auto px-4 py-8 flex flex-wrap gap-6 text-xs text-[#8b949e]">
          <Link href="/terms" className="hover:text-[#e6edf3]">Terms of Service</Link>
          <Link href="/privacy" className="hover:text-[#e6edf3]">Privacy Policy</Link>
          <Link href="/cookies" className="hover:text-[#e6edf3]">Cookie Policy</Link>
        </div>
      </footer>
    </div>
  )
}
