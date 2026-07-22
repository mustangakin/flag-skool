'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { createPost } from '@/actions/posts'
import { Avatar } from '@/components/ui/avatar'
import { Modal } from '@/components/ui/modal'
import { Button } from '@/components/ui/button'
import { POST_BODY_MAX, POST_TITLE_MAX } from '@/lib/validations/post'

export type ComposerCategory = { id: string; name: string; emoji: string | null; adminOnly: boolean }

type PostComposerProps = {
  author: { name: string; avatarUrl: string | null; level: number }
  categories: ComposerCategory[]
  canPostAdminOnly: boolean
}

export function PostComposer({ author, categories, canPostAdminOnly }: PostComposerProps) {
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [categoryId, setCategoryId] = useState<string>('')
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  const postable = categories.filter((c) => !c.adminOnly || canPostAdminOnly)

  function reset() {
    setTitle('')
    setBody('')
    setCategoryId('')
    setError(null)
  }

  function submit() {
    setError(null)
    startTransition(async () => {
      const result = await createPost({
        title: title.trim() || undefined,
        body,
        categoryId: categoryId || null,
      })
      if (result.success) {
        reset()
        setOpen(false)
        router.refresh()
      } else {
        setError(result.error)
      }
    })
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-3 rounded-card border border-border bg-surface p-4 text-left shadow-card transition-colors hover:border-border-strong"
      >
        <Avatar src={author.avatarUrl} name={author.name} size="md" level={author.level} />
        <span className="text-[0.95rem] text-fg-subtle">Write something</span>
      </button>

      <Modal open={open} onClose={() => setOpen(false)} title="Create post">
        <div className="p-5">
          <div className="mb-4 flex items-center gap-3">
            <Avatar src={author.avatarUrl} name={author.name} size="md" level={author.level} />
            <p className="text-sm font-semibold text-fg">{author.name}</p>
          </div>

          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={POST_TITLE_MAX}
            placeholder="Title (optional)"
            className="mb-3 w-full bg-transparent text-lg font-semibold text-fg placeholder:text-fg-subtle focus:outline-none"
          />
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={POST_BODY_MAX}
            placeholder="Write something..."
            rows={6}
            className="w-full resize-y bg-transparent text-sm text-fg placeholder:text-fg-subtle focus:outline-none"
          />

          {error && <p className="mt-2 text-sm text-danger">{error}</p>}

          <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-4">
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="h-9 rounded-lg border border-border bg-surface-2 px-3 text-sm text-fg focus:border-accent focus:outline-none"
            >
              <option value="">No category</option>
              {postable.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.emoji ? `${c.emoji} ` : ''}
                  {c.name}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={() => setOpen(false)} type="button">
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={submit}
                isLoading={isPending}
                disabled={body.trim().length === 0}
                type="button"
              >
                Post
              </Button>
            </div>
          </div>
        </div>
      </Modal>
    </>
  )
}
