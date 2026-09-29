'use client'

import { useState, useTransition } from 'react'
import { ThumbsUp } from 'lucide-react'
import { toggleLike } from '@/actions/likes'

type LikeButtonProps = {
  target: { postId: string } | { commentId: string }
  initialLiked: boolean
  initialCount: number
  size?: 'sm' | 'md'
}

/** Optimistic like toggle for a post or comment. */
export function LikeButton({ target, initialLiked, initialCount, size = 'md' }: LikeButtonProps) {
  const [liked, setLiked] = useState(initialLiked)
  const [count, setCount] = useState(initialCount)
  const [isPending, startTransition] = useTransition()

  function handleClick() {
    const nextLiked = !liked
    setLiked(nextLiked)
    setCount((c) => c + (nextLiked ? 1 : -1))

    startTransition(async () => {
      const result = await toggleLike(target)
      if (!result.success) {
        // roll back
        setLiked(!nextLiked)
        setCount((c) => c + (nextLiked ? -1 : 1))
        return
      }
      setLiked(result.liked)
      setCount(result.likeCount)
    })
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isPending}
      aria-pressed={liked}
      aria-label={liked ? 'Unlike' : 'Like'}
      className={`-mx-2 inline-flex min-h-9 items-center gap-1.5 rounded-md px-2 font-medium tabular-nums transition-[color,transform] active:scale-95 ${
        size === 'sm' ? 'text-caption' : 'text-sm'
      } ${liked ? 'text-accent' : 'text-fg-muted hover:text-fg'}`}
    >
      <ThumbsUp size={size === 'sm' ? 14 : 18} fill={liked ? 'currentColor' : 'none'} aria-hidden />
      <span>{count.toLocaleString()}</span>
    </button>
  )
}
