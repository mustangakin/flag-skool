'use client'

import { useState, useTransition } from 'react'
import { initializeMembershipPayment } from '@/actions/payments'
import { Button } from '@/components/ui/button'

/** Starts Paystack checkout for a paid community membership. */
export function JoinPaidButton({ priceLabel }: { priceLabel: string }) {
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function handleClick() {
    setError(null)
    startTransition(async () => {
      const result = await initializeMembershipPayment()
      if ('url' in result) {
        window.location.href = result.url
      } else {
        setError(result.error)
      }
    })
  }

  return (
    <div className="space-y-2">
      <Button onClick={handleClick} isLoading={isPending} size="lg" className="w-full">
        Join for {priceLabel}
      </Button>
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  )
}
