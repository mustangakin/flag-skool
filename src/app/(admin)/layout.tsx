import type { Metadata } from 'next'
import type { ReactNode } from 'react'

// Login-gated pages: keep them out of search results.
export const metadata: Metadata = { robots: { index: false, follow: false } }

/**
 * The old standalone admin area is retired — every route beneath it now
 * redirects into the inline community admin (settings modal, Classroom,
 * Calendar). This layout is a passthrough kept only so those redirects resolve.
 */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return <>{children}</>
}
