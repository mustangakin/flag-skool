'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { createComment } from '@/actions/comments'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { fieldControlClasses } from '@/components/ui/field'
import { MentionTextarea } from '@/components/feed/mention-textarea'
import { CohostVisibility } from '@/components/agent/cohost-visibility'
import { AvatarUploader } from '@/components/settings/avatar-uploader'
import type { CohostClientConfig } from '@/actions/agent'

type CommentFormProps = {
  postId: string
  parentId?: string | null
  author: { name: string; avatarUrl: string | null; level: number }
  placeholder?: string
  onDone?: () => void
  autoFocus?: boolean
  /** Co-Host settings for this community; undefined or disabled hides the answer control. */
  cohost?: CohostClientConfig
}

export function CommentForm({
  postId,
  parentId = null,
  author,
  placeholder = 'Write a comment...',
  onDone,
  autoFocus = false,
  cohost,
}: CommentFormProps) {
  const [body, setBody] = useState('')
  const [visibility, setVisibility] = useState<'private' | 'public'>(cohost?.defaultVisibility ?? 'private')
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  function submit() {
    if (body.trim().length === 0) return
    setError(null)
    startTransition(async () => {
      const result = await createComment({ postId, parentId, body }, { cohostVisibility: visibility })
      if (result.success) {
        setBody('')
        router.refresh()
        onDone?.()
      } else {
        setError(result.error)
      }
    })
  }

  if (!author.avatarUrl) {
    return (
      <div className="flex-1 space-y-2">
        <p className="text-sm text-fg-muted">Add a profile picture before you comment.</p>
        <AvatarUploader currentUrl={null} name={author.name} />
      </div>
    )
  }

  return (
    <div className="flex gap-3">
      <Avatar src={author.avatarUrl} name={author.name} size="sm" />
      <div className="flex-1">
        <MentionTextarea
          value={body}
          onValueChange={setBody}
          placeholder={placeholder}
          aria-label={placeholder}
          rows={2}
          autoFocus={autoFocus}
          className={`${fieldControlClasses} min-h-11 resize-y px-3 py-2.5`}
        />
        <CohostVisibility cohost={cohost} text={body} value={visibility} onChange={setVisibility} />
        {error && <p role="alert" className="mt-1.5 text-sm text-danger">{error}</p>}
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
