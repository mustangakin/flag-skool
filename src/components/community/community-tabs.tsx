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

function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`)
}

/** `hiddenKeys` are toggleable tabs an admin has hidden; Community/About are never hidden. */
export function CommunityTabs({ slug, hiddenKeys = [] }: { slug: string; hiddenKeys?: string[] }) {
  const pathname = usePathname()
  const hidden = new Set(hiddenKeys)
  const visibleTabs = TABS.filter((tab) => !hidden.has(tab.key))

  return (
    <nav
      aria-label="Community sections"
      className="border-b border-border bg-bg"
    >
      <div className="mx-auto flex max-w-6xl gap-6 overflow-x-auto px-4 sm:px-6">
        {visibleTabs.map((tab) => {
          const href = tab.sub ? `/${slug}/${tab.sub}` : `/${slug}`
          const active = isActive(pathname, href)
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
