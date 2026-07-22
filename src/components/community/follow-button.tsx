'use client'

import { useState, useTransition } from 'react'
import { toggleFollow } from '@/actions/follows'
import { Button } from '@/components/ui/button'

type FollowButtonProps = {
  followeeId: string
  initialFollowing: boolean
}

export function FollowButton({ followeeId, initialFollowing }: FollowButtonProps) {
  const [following, setFollowing] = useState(initialFollowing)
  const [isPending, startTransition] = useTransition()

  function handleClick() {
    const next = !following
    setFollowing(next)
    startTransition(async () => {
      const result = await toggleFollow(followeeId)
      if (!result.success) setFollowing(!next)
      else setFollowing(result.following)
    })
  }

  return (
    <Button
      variant={following ? 'secondary' : 'primary'}
      size="sm"
      onClick={handleClick}
      disabled={isPending}
      className="w-full"
    >
      {following ? 'Following' : 'Follow'}
    </Button>
  )
}
