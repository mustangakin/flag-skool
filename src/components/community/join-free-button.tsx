'use client'

import { useTransition, useState } from 'react'
import { useRouter } from 'next/navigation'
import { joinFree } from '@/actions/membership'
import { useCommunitySlug } from '@/hooks/use-community-slug'
import { Button } from '@/components/ui/button'

/** Free-join CTA. Paid-membership checkout via Paystack is added in a later slice. */
export function JoinFreeButton({ label = 'Join for free' }: { label?: string }) {
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()
  const slug = useCommunitySlug()

  function handleClick() {
    setError(null)
    startTransition(async () => {
      const result = await joinFree()
      if (result.success) {
        router.push(`/${slug}/community`)
        router.refresh()
      } else {
        setError(result.error)
      }
    })
  }

  return (
    <div className="space-y-2">
      <Button onClick={handleClick} isLoading={isPending} size="lg" className="w-full">
        {label}
      </Button>
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  )
}
