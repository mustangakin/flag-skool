'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { flagCommunity, removeCommunity, restoreCommunity, unflagCommunity } from '@/actions/platform/moderation'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'

type Action = 'flag' | 'unflag' | 'remove' | 'restore'

const ACTIONS: Record<Action, { label: string; run: typeof flagCommunity; variant: 'primary' | 'secondary' | 'danger'; confirm: string }> = {
  flag: { label: 'Flag for review', run: flagCommunity, variant: 'danger', confirm: 'Hides it from Discover, stops new joins and payments, and freezes payouts. Members keep access.' },
  unflag: { label: 'Clear flag', run: unflagCommunity, variant: 'secondary', confirm: 'Returns the community to normal: listed, joinable, payouts unfrozen.' },
  remove: { label: 'Remove community', run: removeCommunity, variant: 'danger', confirm: 'Soft-deletes it: the community disappears for everyone and its plan subscription is cancelled. All data is kept and it can be restored.' },
  restore: { label: 'Restore community', run: restoreCommunity, variant: 'secondary', confirm: 'Brings it back as active. The owner will need to restart their plan from Billing.' },
}

/** Which actions make sense from each status. */
const AVAILABLE: Record<string, Action[]> = {
  active: ['flag', 'remove'],
  flagged: ['unflag', 'remove'],
  removed: ['restore'],
}

/**
 * Staff moderation controls. Every action needs a written reason (stored in the
 * audit log) and an explicit second click — no browser confirm() dialogs.
 */
export function ModerationPanel({ communityId, status }: { communityId: string; status: string }) {
  const router = useRouter()
  const [selected, setSelected] = useState<Action | null>(null)
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const available = AVAILABLE[status] ?? []

  function submit() {
    if (!selected) return
    setError(null)
    startTransition(async () => {
      const res = await ACTIONS[selected].run({ communityId, reason })
      if (res.success) {
        setSelected(null)
        setReason('')
        router.refresh()
      } else {
        setError(res.error)
      }
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {available.map((a) => (
          <Button
            key={a}
            variant={selected === a ? 'primary' : ACTIONS[a].variant}
            size="sm"
            onClick={() => {
              setSelected(a)
              setError(null)
            }}
          >
            {ACTIONS[a].label}
          </Button>
        ))}
      </div>

      {selected && (
        <div className="space-y-3 rounded-card border border-border bg-surface-2 p-4">
          <p className="text-sm text-fg-muted">{ACTIONS[selected].confirm}</p>
          <Textarea
            label="Reason (saved to the audit log)"
            value={reason}
            onChange={(e) => setReason(e.target.value.slice(0, 500))}
            placeholder="e.g. Reports of members paying and receiving no content."
          />
          {error && <p className="text-sm text-danger" role="alert">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setSelected(null)}>
              Cancel
            </Button>
            <Button
              variant={ACTIONS[selected].variant === 'danger' ? 'danger' : 'primary'}
              size="sm"
              onClick={submit}
              isLoading={isPending}
              disabled={reason.trim().length < 5}
            >
              Confirm: {ACTIONS[selected].label}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
