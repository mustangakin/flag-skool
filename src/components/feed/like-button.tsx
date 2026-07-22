'use client'

import { useState, useTransition } from 'react'
import { toggleLike } from '@/actions/likes'

type LikeButtonProps = {
  target: { postId: string } | { commentId: string }
  initialLiked: boolean
  initialCount: number
  size?: 'sm' | 'md'
}

function ThumbIcon({ filled }: { filled: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-[1.1em]"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={1.8}
    >
      <path
        d="M7 10v11M2 21h4V10H2v11ZM7 10l4-7a2 2 0 0 1 3.7 1.2L14 10h4.5a2 2 0 0 1 2 2.4l-1.3 6A2 2 0 0 1 17.2 22H7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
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
      className={`inline-flex items-center gap-1.5 rounded-md font-medium transition-colors ${
        size === 'sm' ? 'text-xs' : 'text-sm'
      } ${liked ? 'text-accent' : 'text-fg-muted hover:text-fg'}`}
    >
      <ThumbIcon filled={liked} />
      <span>{count.toLocaleString()}</span>
    </button>
  )
}
