'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

type NavItem = { href: string; label: string; soon?: boolean }

const ITEMS: NavItem[] = [
  { href: '/settings/profile', label: 'Profile' },
  { href: '/settings/account', label: 'Account' },
  { href: '/settings/notifications', label: 'Notifications' },
  { href: '/settings/theme', label: 'Theme' },
  { href: '/settings/payments', label: 'Payment history' },
  { href: '/settings/communities', label: 'Communities', soon: true },
  { href: '/settings/affiliates', label: 'Affiliates', soon: true },
  { href: '/settings/payouts', label: 'Payouts', soon: true },
]

export function SettingsNav() {
  const pathname = usePathname()

  return (
    <nav className="-mx-4 flex gap-1 overflow-x-auto px-4 scrollbar-none lg:mx-0 lg:flex-col lg:px-0" aria-label="Settings">
      {ITEMS.map((item) => {
        const active = pathname === item.href
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={`flex h-9 shrink-0 items-center justify-between gap-2 whitespace-nowrap rounded-lg px-3 text-sm transition-colors ${
              active ? 'bg-surface-2 font-semibold text-fg' : 'text-fg-muted hover:bg-surface-2 hover:text-fg'
            }`}
          >
            {item.label}
            {item.soon && <span className="text-caption text-fg-subtle">Soon</span>}
          </Link>
        )
      })}
    </nav>
  )
}
