'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { disburseCommunityPayout, resolvePayout } from '@/actions/platform/payouts'
import { Button } from '@/components/ui/button'
import { formatNaira } from '@/lib/utils'
import { fieldControlClasses } from '@/components/ui/field'

/** Two-step "Pay out" button: first click arms it, second sends the money. */
export function DisburseButton({
  communityId,
  availableKobo,
  disabledReason,
}: {
  communityId: string
  availableKobo: number
  disabledReason: string | null
}) {
  const router = useRouter()
  const [armed, setArmed] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [isPending, startTransition] = useTransition()

  if (disabledReason) return <span className="text-caption text-fg-subtle">{disabledReason}</span>

  function send() {
    setMessage(null)
    startTransition(async () => {
      const res = await disburseCommunityPayout({ communityId })
      setArmed(false)
      if (res.success) {
        setMessage({ ok: true, text: `Sent ${formatNaira(res.amountKobo)}.` })
        router.refresh()
      } else {
        setMessage({ ok: false, text: res.error })
      }
    })
  }

  return (
    <div className="flex flex-col items-end gap-1">
      {armed ? (
        <div className="flex gap-1.5">
          <Button size="sm" variant="ghost" onClick={() => setArmed(false)}>
            Cancel
          </Button>
          <Button size="sm" onClick={send} isLoading={isPending}>
            Send {formatNaira(availableKobo)}
          </Button>
        </div>
      ) : (
        <Button size="sm" variant="secondary" onClick={() => setArmed(true)}>
          Pay out
        </Button>
      )}
      {message && <p className={`text-caption ${message.ok ? 'text-success' : 'text-danger'}`}>{message.text}</p>}
    </div>
  )
}

/** Settle a stuck payout after checking the Paystack dashboard. */
export function ResolvePayoutControls({ payoutId }: { payoutId: string }) {
  const router = useRouter()
  const [outcome, setOutcome] = useState<'success' | 'failed' | null>(null)
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function submit() {
    if (!outcome) return
    setError(null)
    startTransition(async () => {
      const res = await resolvePayout({ payoutId, outcome, reason })
      if (res.success) router.refresh()
      else setError(res.error)
    })
  }

  if (!outcome) {
    return (
      <div className="flex gap-1.5">
        <Button size="sm" variant="secondary" onClick={() => setOutcome('success')}>
          Mark paid
        </Button>
        <Button size="sm" variant="danger" onClick={() => setOutcome('failed')}>
          Mark failed
        </Button>
      </div>
    )
  }

  return (
    <div className="flex flex-col items-end gap-1.5">
      <input
        value={reason}
        onChange={(e) => setReason(e.target.value.slice(0, 500))}
        placeholder="What did Paystack show?"
        aria-label="Reason"
        className={`${fieldControlClasses} h-11 w-60 px-3 md:h-10 md:text-sm`}
      />
      <div className="flex gap-1.5">
        <Button size="sm" variant="ghost" onClick={() => setOutcome(null)}>
          Cancel
        </Button>
        <Button size="sm" onClick={submit} isLoading={isPending} disabled={reason.trim().length < 5}>
          Confirm {outcome === 'success' ? 'paid' : 'failed'}
        </Button>
      </div>
      {error && <p className="text-caption text-danger">{error}</p>}
    </div>
  )
}
