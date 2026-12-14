"use client"

import { useAuth } from "@/lib/auth"
import { useState, useEffect, useCallback, useRef } from "react"
import { QRCodeSVG } from "qrcode.react"
import { CreditCard, Copy, Check, Clock, CheckCircle2, XCircle, AlertTriangle, ArrowLeft, Loader2 } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { toast } from "sonner"

const CHAINS = {
  eth: { name: "Ethereum", icon: "ETH", tokens: ["native", "usdc"] },
  base: { name: "Base", icon: "BASE", tokens: ["usdc"] },
  bsc: { name: "BNB Chain", icon: "BNB", tokens: ["native"] },
  avax: { name: "Avalanche", icon: "AVAX", tokens: ["native"] },
  sol: { name: "Solana", icon: "SOL", tokens: ["native", "usdc"] },
}

const TOKEN_LABELS = {
  eth: { native: "ETH", usdc: "USDC" },
  base: { native: "ETH", usdc: "USDC" },
  bsc: { native: "BNB", usdc: "USDC" },
  avax: { native: "AVAX", usdc: "USDC" },
  sol: { native: "SOL", usdc: "USDC" },
}

function StatusBadge({ status }) {
  const styles = {
    pending: "bg-[#d29922]/10 text-[#d29922] border-[#d29922]/20",
    partial: "bg-[#d29922]/10 text-[#d29922] border-[#d29922]/20",
    confirmed: "bg-[#3fb950]/10 text-[#3fb950] border-[#3fb950]/20",
    swept: "bg-[#3fb950]/10 text-[#3fb950] border-[#3fb950]/20",
    expired: "bg-[#f85149]/10 text-[#f85149] border-[#f85149]/20",
  }
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${styles[status] || styles.pending}`}>
      {status}
    </span>
  )
}

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false)
  const handleCopy = () => {
    navigator.clipboard.writeText(text)
    setCopied(true)
    toast.success("Copied to clipboard")
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <button onClick={handleCopy} className="p-1.5 rounded-md hover:bg-[#21262d] transition-colors">
      {copied ? <Check className="w-3.5 h-3.5 text-[#3fb950]" /> : <Copy className="w-3.5 h-3.5 text-[#8b949e]" />}
    </button>
  )
}

function Countdown({ expiresAt }) {
  const [remaining, setRemaining] = useState("")

  useEffect(() => {
    const update = () => {
      const diff = new Date(expiresAt) - Date.now()
      if (diff <= 0) { setRemaining("Expired"); return }
      const m = Math.floor(diff / 60000)
      const s = Math.floor((diff % 60000) / 1000)
      setRemaining(`${m}:${s.toString().padStart(2, "0")}`)
    }
    update()
    const iv = setInterval(update, 1000)
    return () => clearInterval(iv)
  }, [expiresAt])

  const isLow = remaining !== "Expired" && parseInt(remaining) < 5
  return (
    <span className={`font-mono text-sm ${isLow ? "text-[#f85149]" : "text-[#d29922]"}`}>
      {remaining}
    </span>
  )
}

export default function BillingPage() {
  const { user, fetchUser } = useAuth()
  const credits = user?.credits || 0

  // Dynamic packs
  const [packs, setPacks] = useState([])
  const [packsLoading, setPacksLoading] = useState(true)

  useEffect(() => {
    fetch("/auth/packs")
      .then(r => r.json())
      .then(body => {
        if (body.status === "success" && body.data) {
          setPacks(body.data.map(p => ({
            id: p.packId,
            price: `$${p.price.toLocaleString("en-US", { minimumFractionDigits: 2 })}`,
            priceNum: p.price,
            credits: p.credits.toLocaleString(),
            short: p.label,
            popular: p.popular,
          })))
        }
      })
      .catch(() => {})
      .finally(() => setPacksLoading(false))
  }, [])

  // Dialog state
  const [open, setOpen] = useState(false)
  const [selectedPack, setSelectedPack] = useState(null)
  const [step, setStep] = useState("chain") // chain, token, paying, confirmed, expired
  const [selectedChain, setSelectedChain] = useState(null)
  const [selectedToken, setSelectedToken] = useState(null)
  const [paymentData, setPaymentData] = useState(null)
  const [paymentStatus, setPaymentStatus] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const pollRef = useRef(null)

  // Promo code state
  const [promoInput, setPromoInput] = useState("")
  const [promoApplied, setPromoApplied] = useState(null) // { discountPercent, finalPrice, savings }
  const [promoLoading, setPromoLoading] = useState(false)
  const [promoError, setPromoError] = useState(null)

  // Payment history
  const [history, setHistory] = useState([])
  const [historyLoading, setHistoryLoading] = useState(true)

  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null

  const authHeaders = useCallback(() => ({
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  }), [token])

  // Fetch payment history on mount
  useEffect(() => {
    if (!token) return
    fetch("/auth/payment/history", { headers: authHeaders() })
      .then(r => r.json())
      .then(body => {
        if (body.status === "success") setHistory(body.data || [])
      })
      .catch(() => {})
      .finally(() => setHistoryLoading(false))
  }, [token, authHeaders])

  // Polling for payment status
  useEffect(() => {
    if (!paymentData?.paymentId || step !== "paying") return

    const poll = async () => {
      try {
        const res = await fetch(`/auth/payment/status/${paymentData.paymentId}`, {
          headers: authHeaders(),
        })
        const body = await res.json()
        if (body.status === "success") {
          const s = body.data.status
          setPaymentStatus(body.data)
          if (s === "confirmed" || s === "swept") {
            setStep("confirmed")
            fetchUser()
            // Refresh history
            fetch("/auth/payment/history", { headers: authHeaders() })
              .then(r => r.json())
              .then(b => { if (b.status === "success") setHistory(b.data || []) })
          } else if (s === "expired") {
            setStep("expired")
          }
        }
      } catch {}
    }

    poll()
    pollRef.current = setInterval(poll, 5000)
    return () => { if (pollRef.current) clearInterval(pollRef.current) }
  }, [paymentData?.paymentId, step, authHeaders, fetchUser])

  // Cleanup polling on dialog close
  useEffect(() => {
    if (!open && pollRef.current) {
      clearInterval(pollRef.current)
      pollRef.current = null
    }
  }, [open])

  const openPayment = (pack) => {
    setSelectedPack(pack)
    setStep("chain")
    setSelectedChain(null)
    setSelectedToken(null)
    setPaymentData(null)
    setPaymentStatus(null)
    setError(null)
    setLoading(false)
    setPromoInput("")
    setPromoApplied(null)
    setPromoError(null)
    setOpen(true)
  }

  const applyPromo = async () => {
    if (!promoInput.trim() || !selectedPack) return
    setPromoLoading(true)
    setPromoError(null)
    try {
      const res = await fetch("/auth/payment/apply-promo", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ code: promoInput.trim(), pack: selectedPack.id }),
      })
      const body = await res.json()
      if (body.status === "success" && body.data.valid) {
        setPromoApplied(body.data)
      } else {
        setPromoError(body.data?.reason || "Invalid promo code")
        setPromoApplied(null)
      }
    } catch {
      setPromoError("Failed to validate code")
    } finally {
      setPromoLoading(false)
    }
  }

  const removePromo = () => {
    setPromoInput("")
    setPromoApplied(null)
    setPromoError(null)
  }

  const selectChain = (chain) => {
    setSelectedChain(chain)
    const tokens = CHAINS[chain].tokens
    if (tokens.length === 1) {
      // Auto-select single token
      selectToken(chain, tokens[0])
    } else {
      setStep("token")
    }
  }

  const selectToken = async (chain, tkn) => {
    setSelectedToken(tkn)
    setLoading(true)
    setError(null)
    setStep("paying")

    try {
      const res = await fetch("/auth/payment/create", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ packId: selectedPack.id, chain: chain || selectedChain, token: tkn, ...(promoApplied ? { promoCode: promoInput.trim() } : {}) }),
      })
      const body = await res.json()
      if (body.status === "success") {
        setPaymentData(body.data)
      } else {
        setError(body.error?.message || "Failed to create payment")
        setStep("chain")
      }
    } catch (err) {
      setError("Network error. Please try again.")
      setStep("chain")
    } finally {
      setLoading(false)
    }
  }

  const resetDialog = () => {
    setStep("chain")
    setSelectedChain(null)
    setSelectedToken(null)
    setPaymentData(null)
    setPaymentStatus(null)
    setError(null)
    setPromoInput("")
    setPromoApplied(null)
    setPromoError(null)
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-white">Billing</h1>

      {/* Credit Balance */}
      <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-6">
        <div className="flex items-center gap-3 mb-1">
          <CreditCard className="w-5 h-5 text-[#22d3ee]" />
          <span className="text-sm text-[#8b949e]">Current Balance</span>
        </div>
        <div className="text-4xl font-bold text-white">{credits.toLocaleString()}</div>
        <div className="text-sm text-[#8b949e] mt-1">credits remaining</div>
      </div>

      {/* Buy Credits */}
      <div>
        <h2 className="text-lg font-semibold text-white mb-4">Buy Credits</h2>
        {packsLoading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-6 h-6 text-[#22d3ee] animate-spin" />
          </div>
        ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {packs.map((p) => (
            <div
              key={p.id}
              onClick={() => openPayment(p)}
              className={`relative rounded-xl border p-5 transition-all hover:shadow-lg cursor-pointer ${
                p.popular
                  ? "border-[#22d3ee]/50 bg-[#22d3ee]/5 hover:shadow-[#22d3ee]/10"
                  : "border-[#30363d] bg-[#161b22] hover:border-[#22d3ee]/30 hover:shadow-[#22d3ee]/5"
              }`}
            >
              {p.popular && (
                <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-3 py-0.5 bg-[#22d3ee] text-[#0d1117] text-[10px] font-bold rounded-full uppercase tracking-wider">
                  Popular
                </div>
              )}
              <div className="text-xl font-bold text-white">{p.price}</div>
              <div className="text-sm text-[#22d3ee] font-medium mt-1">{p.short} credits</div>
              <div className="text-xs text-[#8b949e] mt-0.5">{p.credits}</div>
              <button className="w-full mt-4 py-2 rounded-lg bg-[#22d3ee]/10 border border-[#22d3ee]/20 text-sm text-[#22d3ee] hover:bg-[#22d3ee]/20 transition-colors font-medium">
                Buy Now
              </button>
            </div>
          ))}
        </div>
        )}
        <p className="text-xs text-[#8b949e] mt-4 text-center">
          Crypto payment only (ETH/BNB/AVAX/SOL + USDC). Credits never expire.
        </p>
      </div>

      {/* Payment Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="bg-[#161b22] border-[#30363d] text-white max-w-md">
          <DialogHeader>
            <DialogTitle className="text-white">
              {step === "confirmed" ? "Payment Confirmed" : step === "expired" ? "Payment Expired" : `Buy ${selectedPack?.short} Credits`}
            </DialogTitle>
            <DialogDescription className="text-[#8b949e]">
              {step === "chain" && "Select a blockchain network"}
              {step === "token" && "Select a token to pay with"}
              {step === "paying" && !paymentData && "Creating payment..."}
              {step === "paying" && paymentData && "Send the exact amount to the address below"}
              {step === "confirmed" && "Your credits have been added"}
              {step === "expired" && "This payment request has expired"}
            </DialogDescription>
          </DialogHeader>

          {error && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-[#f85149]/10 border border-[#f85149]/20">
              <AlertTriangle className="w-4 h-4 text-[#f85149] shrink-0" />
              <span className="text-sm text-[#f85149]">{error}</span>
            </div>
          )}

          {/* Step 1: Select Chain */}
          {step === "chain" && (
            <div className="space-y-3">
              {/* Promo Code */}
              <div className="p-3 rounded-lg bg-[#0d1117] border border-[#30363d]">
                <div className="text-xs text-[#8b949e] mb-2">Have a promo code?</div>
                {promoApplied ? (
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-sm font-medium text-[#3fb950]">{promoInput.toUpperCase()}</span>
                      <span className="text-xs text-[#8b949e] ml-2">-{promoApplied.discountPercent}% (save ${promoApplied.savings})</span>
                    </div>
                    <button onClick={removePromo} className="text-xs text-[#f85149] hover:underline">Remove</button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={promoInput}
                      onChange={e => { setPromoInput(e.target.value.toUpperCase()); setPromoError(null) }}
                      placeholder="Enter code"
                      className="flex-1 px-3 py-1.5 rounded-lg bg-[#161b22] border border-[#30363d] text-sm text-[#e6edf3] placeholder-[#484f58] font-mono focus:outline-none focus:border-[#22d3ee]/50"
                    />
                    <button
                      onClick={applyPromo}
                      disabled={!promoInput.trim() || promoLoading}
                      className="px-3 py-1.5 rounded-lg bg-[#22d3ee]/10 border border-[#22d3ee]/20 text-xs text-[#22d3ee] font-medium hover:bg-[#22d3ee]/20 transition-colors disabled:opacity-50"
                    >
                      {promoLoading ? "..." : "Apply"}
                    </button>
                  </div>
                )}
                {promoError && <div className="text-xs text-[#f85149] mt-1.5">{promoError}</div>}
              </div>

              {/* Price summary with discount */}
              {promoApplied && (
                <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#3fb950]/5 border border-[#3fb950]/20">
                  <span className="text-xs text-[#8b949e]">Total:</span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[#8b949e] line-through">${promoApplied.originalPrice}</span>
                    <span className="text-sm font-bold text-[#3fb950]">${promoApplied.finalPrice}</span>
                  </div>
                </div>
              )}

              {Object.entries(CHAINS).map(([key, chain]) => (
                <button
                  key={key}
                  onClick={() => selectChain(key)}
                  className="w-full flex items-center gap-3 p-3 rounded-lg border border-[#30363d] hover:border-[#22d3ee]/30 hover:bg-[#21262d] transition-colors text-left"
                >
                  <div className="w-8 h-8 rounded-full bg-[#22d3ee]/10 flex items-center justify-center text-xs font-bold text-[#22d3ee]">
                    {chain.icon.slice(0, 2)}
                  </div>
                  <div>
                    <div className="text-sm font-medium text-[#e6edf3]">{chain.name}</div>
                    <div className="text-xs text-[#8b949e]">
                      {chain.tokens.map(t => TOKEN_LABELS[key][t]).join(", ")}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Step 2: Select Token */}
          {step === "token" && selectedChain && (
            <div className="space-y-2">
              <button
                onClick={resetDialog}
                className="flex items-center gap-1 text-xs text-[#8b949e] hover:text-[#e6edf3] transition-colors mb-2"
              >
                <ArrowLeft className="w-3 h-3" /> Back
              </button>
              {CHAINS[selectedChain].tokens.map((tkn) => (
                <button
                  key={tkn}
                  onClick={() => selectToken(selectedChain, tkn)}
                  className="w-full flex items-center gap-3 p-3 rounded-lg border border-[#30363d] hover:border-[#22d3ee]/30 hover:bg-[#21262d] transition-colors text-left"
                >
                  <div className="w-8 h-8 rounded-full bg-[#22d3ee]/10 flex items-center justify-center text-xs font-bold text-[#22d3ee]">
                    {TOKEN_LABELS[selectedChain][tkn].slice(0, 2)}
                  </div>
                  <div className="text-sm font-medium text-[#e6edf3]">
                    Pay with {TOKEN_LABELS[selectedChain][tkn]}
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Step 3: Payment Details + QR */}
          {step === "paying" && (
            <div className="space-y-3">
              {loading && !paymentData ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-6 h-6 text-[#22d3ee] animate-spin" />
                </div>
              ) : paymentData ? (
                <>
                  {/* Timer + Amount row */}
                  <div className="flex gap-3">
                    <div className="flex-1 p-2.5 rounded-lg bg-[#0d1117] border border-[#30363d]">
                      <div className="text-[10px] text-[#8b949e] mb-0.5">Expires in</div>
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#d29922]" />
                        <Countdown expiresAt={paymentData.expiresAt} />
                      </div>
                    </div>
                    <div className="flex-[2] p-2.5 rounded-lg bg-[#0d1117] border border-[#30363d]">
                      <div className="text-[10px] text-[#8b949e] mb-0.5">
                        Send exactly
                        <span className="text-[#484f58] ml-1">
                          (${paymentData.finalPriceUsd ?? paymentData.priceUsd ?? selectedPack?.priceNum}
                          {paymentData.promoApplied && <span className="text-[#3fb950]"> -{paymentData.discountPercent}%</span>}
                          )
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-[#22d3ee] font-mono">
                          {paymentData.expectedAmount} {paymentData.tokenSymbol}
                        </span>
                        <CopyButton text={paymentData.expectedAmount} />
                      </div>
                    </div>
                  </div>

                  {/* QR + Address side by side on desktop, stacked on mobile */}
                  <div className="flex flex-col sm:flex-row gap-3">
                    <div className="flex justify-center p-3 bg-white rounded-lg sm:shrink-0">
                      <QRCodeSVG
                        value={paymentData.depositAddress}
                        size={140}
                        level="M"
                        includeMargin={false}
                      />
                    </div>
                    <div className="flex-1 flex flex-col gap-2">
                      <div className="p-2.5 rounded-lg bg-[#0d1117] border border-[#30363d] flex-1">
                        <div className="text-[10px] text-[#8b949e] mb-1">Deposit Address ({CHAINS[paymentData.chain]?.name})</div>
                        <div className="flex items-start gap-1.5">
                          <code className="text-[11px] text-[#e6edf3] font-mono break-all flex-1 leading-relaxed">
                            {paymentData.depositAddress}
                          </code>
                          <CopyButton text={paymentData.depositAddress} />
                        </div>
                      </div>
                      {/* Compact instructions */}
                      <div className="p-2.5 rounded-lg bg-[#d29922]/5 border border-[#d29922]/20">
                        <ul className="text-[10px] text-[#c9d1d9] space-y-0.5">
                          <li><strong className="text-[#d29922]">Exact or more</strong> — overpay = bonus credits</li>
                          <li><strong className="text-[#d29922]">Less</strong> — send remainder to same address within 30min</li>
                          <li>Address is unique — do not reuse. All sales final.</li>
                        </ul>
                      </div>
                    </div>
                  </div>

                  {/* Status indicator */}
                  <div className="flex items-center justify-center gap-2 text-xs text-[#8b949e] py-1">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#22d3ee]" />
                    Waiting for payment...
                  </div>
                </>
              ) : null}
            </div>
          )}

          {/* Step 4: Confirmed */}
          {step === "confirmed" && (
            <div className="flex flex-col items-center py-4 space-y-4">
              <div className="w-16 h-16 rounded-full bg-[#3fb950]/10 flex items-center justify-center">
                <CheckCircle2 className="w-8 h-8 text-[#3fb950]" />
              </div>
              <div className="text-center">
                <div className="text-lg font-semibold text-[#3fb950]">Payment Received!</div>
                <div className="text-sm text-[#8b949e] mt-1">
                  {paymentStatus?.creditsGranted?.toLocaleString() || selectedPack?.credits} credits added to your account
                </div>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="w-full py-2.5 rounded-lg bg-[#3fb950] text-[#0d1117] font-medium text-sm hover:bg-[#3fb950]/90 transition-colors"
              >
                Done
              </button>
            </div>
          )}

          {/* Step 5: Expired */}
          {step === "expired" && (
            <div className="flex flex-col items-center py-4 space-y-4">
              <div className="w-16 h-16 rounded-full bg-[#f85149]/10 flex items-center justify-center">
                <XCircle className="w-8 h-8 text-[#f85149]" />
              </div>
              <div className="text-center">
                <div className="text-lg font-semibold text-[#f85149]">Payment Expired</div>
                <div className="text-sm text-[#8b949e] mt-1">
                  The 30-minute window has passed. Please try again.
                </div>
              </div>
              <button
                onClick={resetDialog}
                className="w-full py-2.5 rounded-lg bg-[#22d3ee]/10 border border-[#22d3ee]/20 text-[#22d3ee] font-medium text-sm hover:bg-[#22d3ee]/20 transition-colors"
              >
                Try Again
              </button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Payment History */}
      <div className="rounded-xl border border-[#30363d] bg-[#161b22] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#30363d]">
          <h2 className="text-sm font-medium text-[#e6edf3]">Payment History</h2>
        </div>
        {historyLoading ? (
          <div className="px-4 py-8 text-center">
            <Loader2 className="w-5 h-5 text-[#8b949e] animate-spin mx-auto" />
          </div>
        ) : history.length === 0 ? (
          <div className="px-4 py-8 text-center text-sm text-[#8b949e]">
            No payments yet. Purchase credits to get started.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#30363d] text-[#8b949e] text-xs">
                  <th className="px-4 py-2 text-left font-medium">Date</th>
                  <th className="px-4 py-2 text-left font-medium">Pack</th>
                  <th className="px-4 py-2 text-left font-medium">Chain / Token</th>
                  <th className="px-4 py-2 text-right font-medium">Amount</th>
                  <th className="px-4 py-2 text-center font-medium">Status</th>
                  <th className="px-4 py-2 text-right font-medium">Credits</th>
                </tr>
              </thead>
              <tbody>
                {history.map((p) => {
                  const pack = packs.find(pk => pk.id === p.packId)
                  return (
                    <tr key={p._id} className="border-b border-[#30363d]/50 hover:bg-[#21262d]/50">
                      <td className="px-4 py-2.5 text-[#8b949e] text-xs">
                        {new Date(p.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-2.5 text-[#e6edf3]">
                        {pack?.short || p.packId} <span className="text-[#8b949e]">(${p.priceUsd})</span>
                      </td>
                      <td className="px-4 py-2.5 text-[#e6edf3]">
                        {p.chain?.toUpperCase()} / {p.tokenSymbol}
                      </td>
                      <td className="px-4 py-2.5 text-right text-[#e6edf3] font-mono text-xs">
                        {p.receivedAmount !== "0" ? p.receivedAmount : p.expectedAmount} {p.tokenSymbol}
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        <StatusBadge status={p.status} />
                      </td>
                      <td className="px-4 py-2.5 text-right text-[#22d3ee] font-medium">
                        {p.creditsGranted > 0 ? `+${p.creditsGranted.toLocaleString()}` : "—"}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
