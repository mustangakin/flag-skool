import type { ReactNode } from 'react'
import { notFound } from 'next/navigation'
import { getCommunityBySlug } from '@/lib/community'

/**
 * Outer community layout for the root-path tenant model (skool.com/{group}).
 * Validates the slug maps to a real community and 404s otherwise; the nested
 * (member) layout adds the member gate + chrome, while the sibling page.tsx is
 * the public about/join landing.
 */
export default async function CommunitySlugLayout({
  children,
  params,
}: {
  children: ReactNode
  params: Promise<{ communitySlug: string }>
}) {
  const { communitySlug } = await params
  const community = await getCommunityBySlug(communitySlug)
  if (!community) notFound()
  return children
}
