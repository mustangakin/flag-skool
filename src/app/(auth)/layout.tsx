import type { ReactNode } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { BrandCrest, BrandMark } from '@/components/layout/brand-mark'
import { PARENT_COMPANY } from '@/lib/seo'

export const metadata: Metadata = {
  robots: { index: false },
}

const PROMISES = [
  'Courses, community and live sessions in one place',
  'Pay in naira by card, bank transfer or USSD',
  'Learn at your own pace, on any phone',
] as const

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      {/* Brand panel: the dimmer sidebar tone, so the form leads. */}
      <aside
        aria-label="About Flag Skool"
        className="hidden flex-col justify-between border-r border-border bg-sidebar p-12 lg:flex"
      >
        <Link href="/" className="self-start rounded-md">
          <BrandCrest className="h-36 w-auto" priority />
        </Link>

        <div className="max-w-md">
          <p className="text-balance font-display text-display-lg text-fg">Learn from creators who build.</p>
          <p className="mt-4 text-lg leading-relaxed text-fg-muted">
            Courses made by practitioners, for people who want to ship real work.
          </p>
          <ul className="mt-8 divide-y divide-border border-y border-border">
            {PROMISES.map((line) => (
              <li key={line} className="py-3 text-sm text-fg-muted">
                {line}
              </li>
            ))}
          </ul>
        </div>

        <p className="text-caption text-fg-subtle">A product of {PARENT_COMPANY}</p>
      </aside>

      {/* Form panel */}
      <main className="flex items-center justify-center px-4 py-12 sm:px-6 lg:px-12">
        <div className="w-full max-w-sm">
          <BrandMark className="mb-10 lg:hidden" />
          {children}
        </div>
      </main>
    </div>
  )
}
