'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { createComment } from '@/actions/comments'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'

type CommentFormProps = {
  postId: string
  parentId?: string | null
  author: { name: string; avatarUrl: string | null; level: number }
  placeholder?: string
  onDone?: () => void
  autoFocus?: boolean
}

export function CommentForm({
  postId,
  parentId = null,
  author,
  placeholder = 'Write a comment...',
  onDone,
  autoFocus = false,
}: CommentFormProps) {
  const [body, setBody] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  function submit() {
    if (body.trim().length === 0) return
    setError(null)
    startTransition(async () => {
      const result = await createComment({ postId, parentId, body })
      if (result.success) {
        setBody('')
        router.refresh()
        onDone?.()
      } else {
        setError(result.error)
      }
    })
  }

  return (
    <div className="flex gap-3">
      <Avatar src={author.avatarUrl} name={author.name} size="sm" />
      <div className="flex-1">
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={placeholder}
          rows={2}
          autoFocus={autoFocus}
          className="w-full resize-y rounded-xl border border-border bg-surface-2 px-3 py-2 text-sm text-fg placeholder:text-fg-subtle focus:border-accent focus:outline-none"
        />
        {error && <p className="mt-1 text-xs text-danger">{error}</p>}
        <div className="mt-2 flex justify-end gap-2">
          {onDone && (
            <Button variant="ghost" size="sm" type="button" onClick={onDone}>
              Cancel
            </Button>
          )}
          <Button
            size="sm"
            type="button"
            onClick={submit}
            isLoading={isPending}
            disabled={body.trim().length === 0}
          >
            Comment
          </Button>
        </div>
      </div>
    </div>
  )
}
