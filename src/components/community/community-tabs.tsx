'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

type Tab = { key: string; label: string; sub: string }

// Community + About are always visible; the middle tabs are admin-toggleable
// (keys match TOGGLEABLE_TABS in the settings Community tab). `sub` is the path
// under the community root (skool.com/{slug}/{sub}); About is the root itself.
const TABS: Tab[] = [
  { key: 'community', label: 'Community', sub: 'community' },
  { key: 'classroom', label: 'Classroom', sub: 'classroom' },
  { key: 'calendar', label: 'Calendar', sub: 'calendar' },
  { key: 'members', label: 'Members', sub: 'members' },
  { key: 'map', label: 'Map', sub: 'map' },
  { key: 'leaderboards', label: 'Leaderboards', sub: 'leaderboards' },
  { key: 'about', label: 'About', sub: '' },
]

// Hidden for beta: the Map page is still a placeholder (#6). The route stays so
// old links don't 404; drop the key from this set once the map ships.
const BETA_HIDDEN_KEYS = new Set(['map'])

/**
 * A tab is active on its own path and its sub-paths. About is the community
 * root, so it must match exactly — otherwise every sub-page would light it up.
 */
export function isTabActive(pathname: string, href: string, exact: boolean): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  if (exact) return path === href
  return path === href || path.startsWith(`${href}/`)
}

/** `hiddenKeys` are toggleable tabs an admin has hidden; Community/About are never hidden. */
export function CommunityTabs({ slug, hiddenKeys = [] }: { slug: string; hiddenKeys?: string[] }) {
  const pathname = usePathname()
  const hidden = new Set(hiddenKeys)
  const visibleTabs = TABS.filter((tab) => !hidden.has(tab.key) && !BETA_HIDDEN_KEYS.has(tab.key))

  return (
    <nav
      aria-label="Community sections"
      className="border-b border-border bg-bg"
    >
      <div className="mx-auto flex max-w-6xl gap-6 overflow-x-auto px-4 sm:px-6">
        {visibleTabs.map((tab) => {
          const href = tab.sub ? `/${slug}/${tab.sub}` : `/${slug}`
          const active = isTabActive(pathname, href, tab.sub === '')
          return (
            <Link
              key={tab.key}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={`relative whitespace-nowrap py-3.5 text-sm transition-colors ${
                active ? 'font-semibold text-fg' : 'font-medium text-fg-muted hover:text-fg'
              }`}
            >
              {tab.label}
              {active && (
                <span className="absolute inset-x-0 -bottom-px h-[2px] rounded-full bg-fg" />
              )}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
