'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Pill } from '@/components/ui/pill'
import type { MemberCounts, MemberFilter } from '@/lib/members'

const OPTIONS: { key: MemberFilter; label: string; count: (c: MemberCounts) => number }[] = [
  { key: 'all', label: 'Members', count: (c) => c.members },
  { key: 'admins', label: 'Admins', count: (c) => c.admins },
  { key: 'online', label: 'Online', count: (c) => c.online },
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
    <div className="flex gap-2 overflow-x-auto scrollbar-none">
      {OPTIONS.map((opt) => (
        <Pill key={opt.key} active={active === opt.key} onClick={() => select(opt.key)}>
          {opt.label}{' '}
          <span className="tabular-nums opacity-70">{opt.count(counts).toLocaleString()}</span>
        </Pill>
      ))}
    </div>
  )
}
