'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

type Tab = { label: string; href: string }

const TABS: Tab[] = [
  { label: 'Community', href: '/community' },
  { label: 'Classroom', href: '/classroom' },
  { label: 'Calendar', href: '/calendar' },
  { label: 'Members', href: '/members' },
  { label: 'Map', href: '/map' },
  { label: 'Leaderboards', href: '/leaderboards' },
  { label: 'About', href: '/about' },
]

function isActive(pathname: string, href: string): boolean {
  if (href === '/community') return pathname === '/community' || pathname.startsWith('/community/')
  return pathname === href || pathname.startsWith(`${href}/`)
}

export function CommunityTabs() {
  const pathname = usePathname()

  return (
    <nav
      aria-label="Community sections"
      className="border-b border-border bg-bg"
    >
      <div className="mx-auto flex max-w-6xl gap-6 overflow-x-auto px-4 sm:px-6">
        {TABS.map((tab) => {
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
