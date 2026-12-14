import "@/app/globals.css"
import Script from "next/script"
import { ThemeProvider } from "@/components/theme/theme-provider"
import { AuthProvider } from "@/lib/auth"
import { CookieBanner } from "@/components/cookie-banner"
import { Suspense } from "react"
import { AnalyticsTracker } from "@/components/analytics-tracker"
import { Inter } from 'next/font/google'

export const metadata = {
  title: {
    default: "SentinelCT — Fast Twitter/X Data API with Crypto Intelligence",
  },
  description: "Real-time Twitter API alternative with contract detection, DexScreener enrichment, and OCR. Pay with crypto. Credits never expire. No developer account needed.",
  metadataBase: new URL("https://sentinel-ct.fun"),
  alternates: {
    canonical: "https://sentinel-ct.fun",
  },
  openGraph: {
    type: "website",
    siteName: "SentinelCT",
    title: "SentinelCT — Fast Twitter/X Data API with Crypto Intelligence",
    description: "Real-time Twitter API alternative with contract detection, DexScreener enrichment, and OCR. Pay with crypto. Credits never expire. No developer account needed.",
    url: "https://sentinel-ct.fun",
    images: [{ url: "https://sentinel-ct.fun/og-default.png", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "SentinelCT — Fast Twitter/X Data API with Crypto Intelligence",
    description: "Real-time Twitter API alternative with contract detection, DexScreener enrichment, and OCR. Pay with crypto. Credits never expire.",
    images: ["https://sentinel-ct.fun/og-default.png"],
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: [
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    shortcut: "/favicon.ico",
    apple: "/apple-touch-icon.png",
  },
}

const inter = Inter({
  weight: ['300', '400', '500', '600', '700'],
  subsets: ['latin'],
  display: 'swap',
})

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  "name": "SentinelCT",
  "applicationCategory": "DeveloperApplication",
  "operatingSystem": "Web",
  "description": "Real-time Twitter/X data API with crypto intelligence, contract detection, and DexScreener enrichment",
  "url": "https://sentinel-ct.fun",
  "offers": {
    "@type": "Offer",
    "price": "4.99",
    "priceCurrency": "USD"
  },
  "provider": {
    "@type": "Organization",
    "name": "SentinelCT"
  }
}

async function getSeoSettings() {
  try {
    const res = await fetch('http://localhost:3200/seo/public', {
      next: { revalidate: 600 },
    })
    if (!res.ok) return null
    return await res.json()
  } catch {
    return null
  }
}

export default async function RootLayout({ children }) {
  const seo = await getSeoSettings()

  // Extract gtag ID from customHeadTags if present
  const gtagMatch = seo?.customHeadTags?.match(
    /googletagmanager\.com\/gtag\/js\?id=(G-[A-Z0-9]+)/
  )
  const gtagId = gtagMatch?.[1]

  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        {seo?.googleVerification && (
          <meta name="google-site-verification" content={seo.googleVerification} />
        )}
        {seo?.bingVerification && (
          <meta name="msvalidate.01" content={seo.bingVerification} />
        )}
        {gtagId && (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${gtagId}`}
              strategy="afterInteractive"
            />
            <Script id="gtag-init" strategy="afterInteractive">
              {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${gtagId}');`}
            </Script>
          </>
        )}
      </head>
      <body className={`${inter.className} bg-[#0d1117] text-[#e6edf3]`}>
        <ThemeProvider>
          <AuthProvider>
            {children}
            <CookieBanner />
            <Suspense fallback={null}><AnalyticsTracker /></Suspense>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
