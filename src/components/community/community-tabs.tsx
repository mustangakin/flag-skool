'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

type Tab = { key: string; label: string; href: string }

// Community + About are always visible; the middle tabs are admin-toggleable
// (keys match TOGGLEABLE_TABS in the settings Community tab).
const TABS: Tab[] = [
  { key: 'community', label: 'Community', href: '/community' },
  { key: 'classroom', label: 'Classroom', href: '/classroom' },
  { key: 'calendar', label: 'Calendar', href: '/calendar' },
  { key: 'members', label: 'Members', href: '/members' },
  { key: 'map', label: 'Map', href: '/map' },
  { key: 'leaderboards', label: 'Leaderboards', href: '/leaderboards' },
  { key: 'about', label: 'About', href: '/about' },
]

function isActive(pathname: string, href: string): boolean {
  if (href === '/community') return pathname === '/community' || pathname.startsWith('/community/')
  return pathname === href || pathname.startsWith(`${href}/`)
}

/** `hiddenKeys` are toggleable tabs an admin has hidden; Community/About are never hidden. */
export function CommunityTabs({ hiddenKeys = [] }: { hiddenKeys?: string[] }) {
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
          const active = isActive(pathname, tab.href)
          return (
            <Link
              key={tab.href}
              href={tab.href}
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
