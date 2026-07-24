'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { startThread } from '@/actions/chat'
import { useCommunitySlug } from '@/hooks/use-community-slug'
import { Button } from '@/components/ui/button'

export function ChatButton({ memberId }: { memberId: string }) {
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()
  const slug = useCommunitySlug()

  function handleClick() {
    setError(null)
    startTransition(async () => {
      const result = await startThread(memberId)
      if (result.success) {
        router.push(`/${slug}/chat?thread=${result.threadId}`)
      } else {
        setError(result.error)
      }
    })
  }

  return (
    <div className="text-right">
      <Button variant="secondary" size="sm" onClick={handleClick} isLoading={isPending}>
        Chat
      </Button>
      {error && <p className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  )
}
