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
    <nav className="flex gap-1 overflow-x-auto lg:flex-col" aria-label="Settings">
      {ITEMS.map((item) => {
        const active = pathname === item.href
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={`flex items-center justify-between whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              active ? 'bg-accent text-accent-fg' : 'text-fg-muted hover:bg-surface-2 hover:text-fg'
            }`}
          >
            {item.label}
            {item.soon && <span className="ml-2 text-xs text-fg-subtle">Soon</span>}
          </Link>
        )
      })}
    </nav>
  )
}
