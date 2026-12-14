import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { SentinelCTLogo } from "@/components/sentinel-logo"

export const metadata = {
  title: "Cookie Policy — SentinelCT",
  description: "How SentinelCT uses cookies for authentication and analytics.",
  alternates: {
    canonical: "https://sentinel-ct.fun/cookies",
  },
}

export default function CookiePage() {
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
        <h1 className="text-3xl font-bold text-white mb-2">Cookie Policy</h1>
        <p className="text-sm text-[#8b949e] mb-10">Last updated: April 1, 2026</p>

        <div className="space-y-8 text-[#c9d1d9] text-sm leading-relaxed">
          <section>
            <h2 className="text-lg font-semibold text-white mb-3">What Are Cookies?</h2>
            <p>Cookies are small text files stored on your device when you visit a website. They help the website remember your preferences and provide a better experience.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">Cookies We Use</h2>

            <div className="rounded-xl border border-[#30363d] overflow-hidden mt-4">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#30363d] bg-[#161b22]">
                    <th className="text-left px-4 py-3 text-[#8b949e] font-medium">Type</th>
                    <th className="text-left px-4 py-3 text-[#8b949e] font-medium">Purpose</th>
                    <th className="text-left px-4 py-3 text-[#8b949e] font-medium">Required</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-[#30363d]/50">
                    <td className="px-4 py-3 text-white font-medium">Essential</td>
                    <td className="px-4 py-3">Authentication session tokens (JWT). Required for logging in and accessing your dashboard and API key.</td>
                    <td className="px-4 py-3 text-green-400">Yes</td>
                  </tr>
                  <tr className="border-b border-[#30363d]/50">
                    <td className="px-4 py-3 text-white font-medium">Preferences</td>
                    <td className="px-4 py-3">Stores your cookie consent choice and admin panel API key for convenience.</td>
                    <td className="px-4 py-3 text-green-400">Yes</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 text-white font-medium">Analytics</td>
                    <td className="px-4 py-3">Helps us understand how visitors use the site so we can improve the experience. No personally identifiable information is collected.</td>
                    <td className="px-4 py-3 text-[#d29922]">Optional</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">Managing Cookies</h2>
            <p>When you first visit our site, a cookie consent banner allows you to choose between accepting all cookies or essential cookies only. You can change your preference at any time by clearing your browser&apos;s localStorage and revisiting the site.</p>
            <p className="mt-3">You can also manage cookies through your browser settings:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1.5">
              <li><strong className="text-white">Chrome:</strong> Settings &gt; Privacy and Security &gt; Cookies</li>
              <li><strong className="text-white">Firefox:</strong> Settings &gt; Privacy &amp; Security &gt; Cookies</li>
              <li><strong className="text-white">Safari:</strong> Preferences &gt; Privacy &gt; Manage Website Data</li>
              <li><strong className="text-white">Edge:</strong> Settings &gt; Cookies and Site Permissions</li>
            </ul>
            <p className="mt-3">Note: Disabling essential cookies will prevent you from logging in and using the Service.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">Third-Party Cookies</h2>
            <p>We use Google reCAPTCHA to protect our registration and login forms from automated abuse. Google may set cookies as part of this service. Please refer to <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className="text-[#22d3ee] hover:underline">Google&apos;s Privacy Policy</a> for details.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-white mb-3">Contact</h2>
            <p>For questions about our cookie practices, please contact us at <a href="mailto:support.sentinelct@gmail.com" className="text-[#22d3ee] hover:underline">support.sentinelct@gmail.com</a>.</p>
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
