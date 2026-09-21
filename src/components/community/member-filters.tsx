'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import type { MemberCounts, MemberFilter } from '@/lib/members'

const OPTIONS: { key: MemberFilter; label: (c: MemberCounts) => string }[] = [
  { key: 'all', label: (c) => `Members ${c.members.toLocaleString()}` },
  { key: 'admins', label: (c) => `Admins ${c.admins.toLocaleString()}` },
  { key: 'online', label: (c) => `Online ${c.online.toLocaleString()}` },
]

export function MemberFilters({ counts }: { counts: MemberCounts }) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const active = (params.get('filter') as MemberFilter) ?? 'all'

  function select(key: MemberFilter) {
    // Stay on this community's members page and keep the admin status/sort params.
    const next = new URLSearchParams(params.toString())
    if (key === 'all') next.delete('filter')
    else next.set('filter', key)
    const qs = next.toString()
    router.push(qs ? `${pathname}?${qs}` : pathname)
  }

  return (
    <div className="flex gap-2">
      {OPTIONS.map((opt) => {
        const isActive = active === opt.key
        return (
          <button
            key={opt.key}
            type="button"
            onClick={() => select(opt.key)}
            className={`rounded-pill px-3.5 py-1.5 text-sm font-medium transition-colors ${
              isActive ? 'bg-surface-2 text-fg' : 'text-fg-muted hover:text-fg'
            }`}
          >
            {opt.label(counts)}
          </button>
        )
      })}
    </div>
  )
}
