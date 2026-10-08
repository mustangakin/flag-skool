'use client'

import { Pill } from '@/components/ui/pill'
import type { CohostClientConfig } from '@/actions/agent'
import { mentionsCohost } from '@/lib/mentions'
import { CohostMark } from '@/components/agent/cohost-mark'

/** Shown under a composer once the text tags @cohost: who will see the answer. */
export function CohostVisibility({
  cohost,
  text,
  value,
  onChange,
}: {
  cohost: CohostClientConfig | undefined
  text: string
  value: 'private' | 'public'
  onChange: (v: 'private' | 'public') => void
}) {
  if (!cohost?.enabled || !mentionsCohost(text)) return null
  return (
    <div role="radiogroup" aria-label={`Who sees ${cohost.displayName}’s answer`} className="mt-2 flex flex-wrap items-center gap-2">
      <CohostMark size="xs" />
      <span className="text-caption text-fg-muted">{cohost.displayName}’s answer:</span>
      <Pill role="radio" aria-checked={value === 'private'} active={value === 'private'} onClick={() => onChange('private')}>
        Only me
      </Pill>
      {cohost.allowPublic && (
        <Pill role="radio" aria-checked={value === 'public'} active={value === 'public'} onClick={() => onChange('public')}>
          Everyone
        </Pill>
      )}
    </div>
  )
}
