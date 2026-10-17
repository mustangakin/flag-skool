'use client'

import { useTransition } from 'react'
import { initializeMembershipPayment } from '@/actions/payments'
import { usePaystackCheckout } from '@/hooks/use-paystack-checkout'
import { Button } from '@/components/ui/button'

/**
 * Starts Paystack checkout for a paid community membership. The member pays in
 * an in-page modal (InlineJS) rather than being redirected to Paystack.
 */
export function JoinPaidButton({ priceLabel, communitySlug }: { priceLabel: string; communitySlug: string }) {
  const [isPending, startTransition] = useTransition()
  const { open, isPaying, error, clearError } = usePaystackCheckout({
    redirectTo: `/${communitySlug}/community`,
  })

  function handleClick() {
    clearError()
    startTransition(async () => {
      const result = await initializeMembershipPayment()
      await open(result)
    })
  }

  return (
    <div className="space-y-2">
      <Button onClick={handleClick} isLoading={isPending || isPaying} size="lg" className="w-full">
        Join for {priceLabel}
      </Button>
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  )
}
