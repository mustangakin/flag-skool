'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { LucideIcon } from 'lucide-react'
import { CalendarDays, GraduationCap, Info, Map, MessagesSquare, Trophy, Users } from 'lucide-react'

export type CommunityTab = { key: string; label: string; sub: string; icon: LucideIcon }

// Community + About are always visible; the middle tabs are admin-toggleable
// (keys match TOGGLEABLE_TABS in the settings Community tab). `sub` is the path
// under the community root (skool.com/{slug}/{sub}). About has its own route for
// members: the root is the public landing, which sends members to the feed.
// Order here is also the mobile tab bar's priority order.
const TABS: CommunityTab[] = [
  { key: 'community', label: 'Community', sub: 'community', icon: MessagesSquare },
  { key: 'classroom', label: 'Classroom', sub: 'classroom', icon: GraduationCap },
  { key: 'calendar', label: 'Calendar', sub: 'calendar', icon: CalendarDays },
  { key: 'members', label: 'Members', sub: 'members', icon: Users },
  { key: 'map', label: 'Map', sub: 'map', icon: Map },
  { key: 'leaderboards', label: 'Leaderboards', sub: 'leaderboards', icon: Trophy },
  { key: 'about', label: 'About', sub: 'about', icon: Info },
]

// Hidden for beta: the Map page is still a placeholder (#6). The route stays so
// old links don't 404; drop the key from this set once the map ships.
const BETA_HIDDEN_KEYS = new Set(['map'])

/** Tabs to show, in order, after removing admin-hidden and beta-hidden ones. */
export function getVisibleTabs(hiddenKeys: string[] = []): CommunityTab[] {
  const hidden = new Set(hiddenKeys)
  return TABS.filter((tab) => !hidden.has(tab.key) && !BETA_HIDDEN_KEYS.has(tab.key))
}

/** A tab is active on its own path and its sub-paths (not on a sibling sharing a prefix). */
export function isTabActive(pathname: string, href: string): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  return path === href || path.startsWith(`${href}/`)
}

/**
 * Desktop/tablet section tabs under the community header (md and up). Phones
 * use MobileTabBar instead. `hiddenKeys` are toggleable tabs an admin has
 * hidden; Community/About are never hidden.
 */
export function CommunityTabs({ slug, hiddenKeys = [] }: { slug: string; hiddenKeys?: string[] }) {
  const pathname = usePathname()
  const visibleTabs = getVisibleTabs(hiddenKeys)

  return (
    <nav
      aria-label="Community sections"
      className="hidden border-b border-border bg-bg/90 backdrop-blur-md md:block"
    >
      <div className="scrollbar-none mx-auto flex max-w-6xl gap-7 overflow-x-auto px-4 sm:px-6">
        {visibleTabs.map((tab) => {
          const href = `/${slug}/${tab.sub}`
          const active = isTabActive(pathname, href)
          return (
            <Link
              key={tab.key}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={`relative whitespace-nowrap py-3 text-sm transition-colors ${
                active ? 'font-semibold text-fg' : 'text-fg-muted hover:text-fg'
              }`}
            >
              {tab.label}
              {active && <span className="absolute inset-x-0 -bottom-px h-0.5 bg-fg" />}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
