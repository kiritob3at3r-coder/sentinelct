import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { SentinelCTLogo } from "@/components/sentinel-logo"

export const metadata = {
  title: "Terms of Service — SentinelCT",
  description: "SentinelCT Terms of Service. Read our terms and conditions for using our API services.",
  alternates: {
    canonical: "https://sentinel-ct.fun/terms",
  },
}

export default function TermsPage() {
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
        <h1 className="text-3xl font-bold text-white mb-2">Terms of Service</h1>
        <p className="text-sm text-[#8b949e] mb-10">Last updated: April 1, 2026</p>

        <div className="space-y-8 text-[#c9d1d9] text-sm leading-relaxed">
          <section>
            <h2 className="text-lg font-semibold text-white mb-3">1. Acceptance of Terms</h2>
            <p>By accessing or using the SentinelCT API service (&quot;Service&quot;), you agree to be bound by these Terms of Service (&quot;Terms&quot;). If you do not agree to these Terms, you may not use the Service. These Terms apply to all users, including developers, businesses, and any other entities accessing the Service.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">2. Description of Service</h2>
            <p>SentinelCT provides a real-time data API service that delivers Twitter/X platform data, including user profiles, tweets, search results, trending topics, and related analytics. The Service includes crypto intelligence features such as contract detection and market data enrichment. The Service is provided on a credit-based billing model.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">3. Account Registration</h2>
            <p>To use the Service, you must create an account and provide accurate, complete information. You are responsible for maintaining the confidentiality of your API key and account credentials. You agree to notify us immediately of any unauthorized access to your account. You must be at least 18 years of age to create an account.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">4. Credits and Payment</h2>
            <p>The Service operates on a credit-based system. Credits are purchased through cryptocurrency payment and are non-refundable. Each API call deducts credits based on the type and volume of data returned. Credit balances do not expire. Prices and credit costs are subject to change with reasonable notice. Overpayments result in proportionally additional credits.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">5. Acceptable Use</h2>
            <p>You agree not to:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1.5">
              <li>Use the Service for any unlawful purpose or in violation of any applicable laws</li>
              <li>Attempt to reverse-engineer, decompile, or derive the source code of the Service</li>
              <li>Share, resell, or redistribute your API key without authorization</li>
              <li>Exceed rate limits or attempt to circumvent usage restrictions</li>
              <li>Use the Service to harass, stalk, or harm individuals</li>
              <li>Interfere with or disrupt the integrity or performance of the Service</li>
              <li>Use automated tools to create multiple accounts to circumvent limits</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">6. Data Usage</h2>
            <p>Data provided through the Service is delivered &quot;as-is&quot; without guarantees of accuracy, completeness, or timeliness. You are solely responsible for how you use, store, and process data obtained through the Service. You must comply with all applicable data protection and privacy laws in your jurisdiction when handling data from the Service. Tweet data is available for a limited retention period of 24 hours.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">7. Service Availability</h2>
            <p>We strive to maintain high availability but do not guarantee uninterrupted access to the Service. The Service may be temporarily unavailable due to maintenance, updates, or factors beyond our control. We reserve the right to modify, suspend, or discontinue any part of the Service at any time with reasonable notice where practicable.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">8. Account Suspension</h2>
            <p>We reserve the right to suspend or terminate your account if we reasonably believe you are violating these Terms or engaging in abusive behavior. Suspended accounts may forfeit remaining credits. We will make reasonable efforts to notify you before suspension except in cases of severe or immediate violations.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">9. Intellectual Property</h2>
            <p>The Service, including its design, technology, and documentation, is the intellectual property of SentinelCT. You are granted a limited, non-exclusive, non-transferable license to use the Service in accordance with these Terms. This license does not include the right to sublicense, sell, or commercially exploit the Service itself.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">10. Disclaimer</h2>
            <p>SentinelCT is not affiliated with, endorsed by, or officially connected with Twitter, Inc., X Corp., or any of their subsidiaries or affiliates. The Service is provided &quot;as-is&quot; and &quot;as available&quot; without warranties of any kind, either express or implied, including but not limited to implied warranties of merchantability, fitness for a particular purpose, or non-infringement.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">11. Limitation of Liability</h2>
            <p>To the maximum extent permitted by law, SentinelCT shall not be liable for any indirect, incidental, special, consequential, or punitive damages, including but not limited to loss of profits, trading losses, missed opportunities, data loss, or any damages arising from your use of or inability to use the Service. Our total liability for any claims arising under these Terms shall not exceed the amount you have paid for the Service in the preceding 12 months.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">12. Indemnification</h2>
            <p>You agree to indemnify and hold harmless SentinelCT, its officers, directors, employees, and agents from any claims, damages, losses, or expenses arising from your use of the Service or your violation of these Terms.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">13. Changes to Terms</h2>
            <p>We reserve the right to modify these Terms at any time. Changes will be communicated via email or through the Service. Continued use of the Service after changes constitutes acceptance of the modified Terms.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">14. Contact</h2>
            <p>For questions about these Terms, please contact us at <a href="mailto:support.sentinelct@gmail.com" className="text-[#22d3ee] hover:underline">support.sentinelct@gmail.com</a>.</p>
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
