'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import type { MemberCounts, MemberFilter } from '@/lib/members'

const OPTIONS: { key: MemberFilter; label: (c: MemberCounts) => string }[] = [
  { key: 'all', label: (c) => `Members ${c.members.toLocaleString()}` },
  { key: 'admins', label: (c) => `Admins ${c.admins.toLocaleString()}` },
  { key: 'online', label: (c) => `Online ${c.online.toLocaleString()}` },
]

export function MemberFilters({ counts }: { counts: MemberCounts }) {
  const router = useRouter()
  const params = useSearchParams()
  const active = (params.get('filter') as MemberFilter) ?? 'all'

  function select(key: MemberFilter) {
    router.push(key === 'all' ? '/members' : `/members?filter=${key}`)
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
