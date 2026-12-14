import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { SentinelCTLogo } from "@/components/sentinel-logo"

export const metadata = {
  title: "Privacy Policy — SentinelCT",
  description: "How SentinelCT handles your data. GDPR compliant.",
  alternates: {
    canonical: "https://sentinel-ct.fun/privacy",
  },
}

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[#0d1117]">
      <div className="border-b border-[#30363d] bg-[#0d1117]">
        <div className="max-w-3xl mx-auto px-4 py-6 flex items-center gap-4">
          <Link href="/" className="flex items-center gap-1.5 text-sm text-[#8b949e] hover:text-[#e6edf3] transition-colors">
            <ArrowLeft className="w-4 h-4" />Back
          </Link>
          <div className="h-4 w-px bg-[#30363d]" />
          <Link href="/"><SentinelCTLogo className="h-7" /></Link>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 py-12">
        <h1 className="text-3xl font-bold text-white mb-2">Privacy Policy</h1>
        <p className="text-sm text-[#8b949e] mb-10">Last updated: April 1, 2026</p>

        <div className="space-y-8 text-[#c9d1d9] text-sm leading-relaxed">
          <section>
            <h2 className="text-lg font-semibold text-white mb-3">1. Introduction</h2>
            <p>SentinelCT (&quot;we,&quot; &quot;us,&quot; or &quot;our&quot;) is committed to protecting your privacy. This Privacy Policy explains how we collect, use, store, and protect your personal data when you use our API service and website. By using our Service, you consent to the data practices described in this policy.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">2. Data We Collect</h2>
            <p>We collect the following categories of personal data:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1.5">
              <li><strong className="text-white">Account Information:</strong> Name, email address, and encrypted password when you register</li>
              <li><strong className="text-white">Payment Information:</strong> Cryptocurrency wallet addresses and transaction details for credit purchases (we do not store private keys)</li>
              <li><strong className="text-white">Usage Data:</strong> API request logs including endpoints accessed, timestamps, IP addresses, and credit consumption</li>
              <li><strong className="text-white">Technical Data:</strong> Browser type, device information, and cookies for authentication and analytics purposes</li>
              <li><strong className="text-white">Communication Data:</strong> Support ticket content and email correspondence</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">3. How We Use Your Data</h2>
            <p>We use your personal data for the following purposes:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1.5">
              <li>To provide, maintain, and improve the Service</li>
              <li>To authenticate your identity and manage your account</li>
              <li>To process payments and manage credit balances</li>
              <li>To monitor usage, enforce rate limits, and prevent abuse</li>
              <li>To communicate with you about your account, service updates, and support requests</li>
              <li>To comply with legal obligations</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">4. Data Sharing</h2>
            <p>We do not sell your personal data to third parties. We may share data only in the following limited circumstances:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1.5">
              <li><strong className="text-white">Service Providers:</strong> With trusted third-party services that assist in operating the Service (e.g., payment processing, email delivery)</li>
              <li><strong className="text-white">Legal Requirements:</strong> When required by law, regulation, or legal process</li>
              <li><strong className="text-white">Protection:</strong> To protect our rights, safety, or property, or that of our users</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">5. Data Retention</h2>
            <ul className="list-disc pl-6 space-y-1.5">
              <li><strong className="text-white">Account Data:</strong> Retained for as long as your account is active. Deleted upon account deletion request</li>
              <li><strong className="text-white">Usage Logs:</strong> Retained for 90 days, then automatically deleted</li>
              <li><strong className="text-white">Payment Records:</strong> Retained for up to 7 years for accounting and legal compliance</li>
              <li><strong className="text-white">Support Tickets:</strong> Retained for 1 year after resolution</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">6. Data Security</h2>
            <p>We implement appropriate technical and organizational measures to protect your personal data, including encryption at rest and in transit, secure password hashing, and access controls. However, no method of transmission over the Internet is 100% secure, and we cannot guarantee absolute security.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">7. Your Rights (GDPR)</h2>
            <p>If you are located in the European Economic Area, you have the following rights under the General Data Protection Regulation:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1.5">
              <li><strong className="text-white">Right of Access:</strong> Request a copy of the personal data we hold about you</li>
              <li><strong className="text-white">Right to Rectification:</strong> Request correction of inaccurate personal data</li>
              <li><strong className="text-white">Right to Erasure:</strong> Request deletion of your personal data</li>
              <li><strong className="text-white">Right to Restriction:</strong> Request restriction of processing of your personal data</li>
              <li><strong className="text-white">Right to Data Portability:</strong> Request transfer of your data in a structured format</li>
              <li><strong className="text-white">Right to Object:</strong> Object to processing of your personal data</li>
            </ul>
            <p className="mt-3">To exercise these rights, contact us at <a href="mailto:support.sentinelct@gmail.com" className="text-[#22d3ee] hover:underline">support.sentinelct@gmail.com</a>. We will respond within 30 days.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">8. Cookies</h2>
            <p>We use cookies for authentication and to improve your experience. For details, please see our <Link href="/cookies" className="text-[#22d3ee] hover:underline">Cookie Policy</Link>.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">9. Children&apos;s Privacy</h2>
            <p>The Service is not intended for individuals under 18 years of age. We do not knowingly collect personal data from children.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">10. Changes to This Policy</h2>
            <p>We may update this Privacy Policy from time to time. Changes will be posted on this page with an updated &quot;Last updated&quot; date. Continued use of the Service constitutes acceptance of the revised policy.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">11. Contact</h2>
            <p>For privacy-related inquiries, please contact us at <a href="mailto:support.sentinelct@gmail.com" className="text-[#22d3ee] hover:underline">support.sentinelct@gmail.com</a>.</p>
          </section>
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
