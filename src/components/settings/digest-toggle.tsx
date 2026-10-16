'use client'

import { useState, useTransition } from 'react'
import { Mail } from 'lucide-react'
import { setDigestOptIn } from '@/actions/notifications'
import { SettingRow, Toggle } from '@/components/admin/settings/settings-ui'

/** Opt-in switch for the weekly email digest. Saves immediately; reverts on failure. */
export function DigestToggle({ initial }: { initial: boolean }) {
  const [on, setOn] = useState(initial)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function change(next: boolean) {
    setError(null)
    setOn(next)
    startTransition(async () => {
      const res = await setDigestOptIn({ optIn: next })
      if (!res.success) {
        setOn(!next)
        setError(res.error)
      }
    })
  }

  return (
    <>
      <SettingRow
        icon={Mail}
        title="Weekly email digest"
        description="One email a week with comments, replies and classroom updates you haven't seen. Skipped when there's nothing new."
      >
        <Toggle checked={on} onChange={change} label="Weekly email digest" disabled={isPending} />
      </SettingRow>
      {error && (
        <p role="alert" className="px-4 py-2 text-sm text-danger">
          {error}
        </p>
      )}
    </>
  )
}
