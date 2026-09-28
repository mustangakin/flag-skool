import type { Metadata } from 'next'
import { Bricolage_Grotesque, Instrument_Sans, JetBrains_Mono } from 'next/font/google'
import { LucideProvider } from 'lucide-react'
import { ThemeProvider } from '@/components/theme/theme-provider'
import { appUrl } from '@/lib/app-url'
import { BASE_OPEN_GRAPH, BRAND_NAME, DEFAULT_DESCRIPTION, PARENT_COMPANY, SEO_KEYWORDS } from '@/lib/seo'
import './globals.css'

// Display face: page titles, hero, stats only. One weight keeps the budget small.
const displayFace = Bricolage_Grotesque({
  variable: '--font-display-face',
  weight: '600',
  subsets: ['latin'],
  display: 'swap',
})

// UI and body face (variable: 400 body / 600 emphasis).
const uiFace = Instrument_Sans({
  variable: '--font-ui',
  subsets: ['latin'],
  display: 'swap',
})

// Code in lessons and the editor; not on the critical path.
const codeFace = JetBrains_Mono({
  variable: '--font-code',
  weight: '400',
  subsets: ['latin'],
  display: 'swap',
  preload: false,
})

export const metadata: Metadata = {
  metadataBase: new URL(appUrl()),
  title: {
    default: `${BRAND_NAME} — Online school & paid community platform for Africa`,
    template: `%s | ${BRAND_NAME}`,
  },
  description: DEFAULT_DESCRIPTION,
  applicationName: BRAND_NAME,
  keywords: [...SEO_KEYWORDS],
  publisher: PARENT_COMPANY,
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 },
  },
  openGraph: { ...BASE_OPEN_GRAPH },
  twitter: {
    card: 'summary_large_image',
  },
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${displayFace.variable} ${uiFace.variable} ${codeFace.variable}`}
      suppressHydrationWarning
    >
      <body>
        {/* One icon set, one stroke: 1.5px at 20px unless a call site sizes it. */}
        <LucideProvider strokeWidth={1.5} size={20}>
          <ThemeProvider>{children}</ThemeProvider>
        </LucideProvider>
      </body>
    </html>
  )
}
