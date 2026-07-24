'use client'

import { usePathname } from 'next/navigation'

/**
 * The active community slug, read from the root path segment (skool.com/{slug}/…).
 * Safe for any client component rendered under a community route. Server
 * components should use their route `params` or `getCurrentCommunity()` instead.
 */
export function useCommunitySlug(): string {
  const pathname = usePathname()
  return pathname.split('/')[1] ?? ''
}
