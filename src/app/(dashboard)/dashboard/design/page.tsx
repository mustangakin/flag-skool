import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { DesignReference } from '@/components/design/design-reference'

export const metadata: Metadata = { title: 'Design reference' }

/** Living reference for DESIGN.md: tokens and primitives in both themes. Development only. */
export default function DesignPage() {
  if (process.env.NODE_ENV === 'production') notFound()
  return <DesignReference />
}
