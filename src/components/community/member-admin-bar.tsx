'use client'

import { useState, useTransition } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { exportMembersCsv } from '@/actions/admin/members'
import { Download } from 'lucide-react'
import { buttonClasses } from '@/components/ui/button-classes'
import { MEMBER_SORTS, MEMBER_STATUSES, type MemberSort, type MemberStatus } from '@/types/members'

const STATUS_LABEL: Record<MemberStatus, string> = {
  all: 'All statuses',
  active: 'Active',
  canceled: 'Cancelled',
  expired: 'Expired',
}

const SORT_LABEL: Record<MemberSort, string> = {
  recent: 'Newest first',
  oldest: 'Oldest first',
  name: 'Name (A–Z)',
  level: 'Highest level',
}

/** Admin-only controls above the members list: status filter, sort, CSV export. */
export function MemberAdminBar({
  status,
  sort,
}: {
  status: MemberStatus
  sort: MemberSort
}) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function setParam(key: string, value: string, fallback: string) {
    const next = new URLSearchParams(params.toString())
    if (value === fallback) next.delete(key)
    else next.set(key, value)
    const qs = next.toString()
    router.push(qs ? `${pathname}?${qs}` : pathname)
  }

  function exportCsv() {
    setError(null)
    startTransition(async () => {
      const res = await exportMembersCsv()
      if (!res.success) {
        setError(res.error)
        return
      }
      // Trigger a client-side download of the generated CSV.
      const blob = new Blob([res.csv], { type: 'text/csv;charset=utf-8;' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = res.filename
      a.click()
      URL.revokeObjectURL(url)
    })
  }

  const selectClass =
    'h-9 rounded-lg border border-input bg-surface px-2.5 text-sm text-fg transition-colors hover:border-fg-subtle focus:border-accent focus:outline-none focus:ring-3 focus:ring-accent/15'

  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        aria-label="Filter by status"
        value={status}
        onChange={(e) => setParam('status', e.target.value, 'active')}
        className={selectClass}
      >
        {MEMBER_STATUSES.map((s) => (
          <option key={s} value={s}>
            {STATUS_LABEL[s]}
          </option>
        ))}
      </select>

      <select
        aria-label="Sort members"
        value={sort}
        onChange={(e) => setParam('sort', e.target.value, 'oldest')}
        className={selectClass}
      >
        {MEMBER_SORTS.map((s) => (
          <option key={s} value={s}>
            {SORT_LABEL[s]}
          </option>
        ))}
      </select>

      <button
        type="button"
        onClick={exportCsv}
        disabled={isPending}
        className={buttonClasses({ variant: 'ghost', size: 'sm' })}
      >
        <Download size={16} aria-hidden />
        {isPending ? 'Exporting…' : 'Export CSV'}
      </button>

      {error && <span role="alert" className="text-sm text-danger">{error}</span>}
    </div>
  )
}
