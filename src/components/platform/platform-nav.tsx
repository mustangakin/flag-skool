'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const ITEMS = [
  { href: '/platform', label: 'Overview' },
  { href: '/platform/communities', label: 'Communities' },
  { href: '/platform/payouts', label: 'Payouts' },
]

/** Console tabs. Selection is ink, not red (DESIGN.md principle 2). */
export function PlatformNav() {
  const pathname = usePathname()
  return (
    <nav className="-mb-px flex gap-1 overflow-x-auto scrollbar-none" aria-label="Platform console">
      {ITEMS.map((item) => {
        const active = item.href === '/platform' ? pathname === item.href : pathname.startsWith(item.href)
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={`flex h-11 items-center whitespace-nowrap border-b-2 px-3 text-sm font-semibold transition-colors duration-120 ${
              active ? 'border-fg text-fg' : 'border-transparent text-fg-muted hover:text-fg'
            }`}
          >
            {item.label}
          </Link>
        )
      })}
    </nav>
  )
}
