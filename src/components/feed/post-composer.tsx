'use client'

import { useRef, useState, useTransition } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { createPost, uploadPostImage } from '@/actions/posts'
import { Avatar } from '@/components/ui/avatar'
import { Modal } from '@/components/ui/modal'
import { Button } from '@/components/ui/button'
import { POST_BODY_MAX, POST_TITLE_MAX } from '@/lib/validations/post'
import { MAX_POST_MEDIA } from '@/lib/post-media'
import { shrinkForUpload } from '@/lib/shrink-image'

/** An image being attached: shown from a local preview until its upload returns a URL. */
type Attachment = { key: string; preview: string; url: string | null }

function PaperclipIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="size-5" aria-hidden>
      <path
        d="m21 11.5-8.6 8.6a5.5 5.5 0 0 1-7.8-7.8l8.6-8.6a3.7 3.7 0 0 1 5.2 5.2l-8.6 8.6a1.8 1.8 0 0 1-2.6-2.6l7.9-7.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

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
  const [attachments, setAttachments] = useState<Attachment[]>([])
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const fileInput = useRef<HTMLInputElement>(null)
  const router = useRouter()

  const postable = categories.filter((c) => !c.adminOnly || canPostAdminOnly)

  const uploading = attachments.some((a) => a.url === null)
  const uploaded = attachments.flatMap((a) => (a.url ? [{ kind: 'image' as const, url: a.url }] : []))

  function reset() {
    attachments.forEach((a) => URL.revokeObjectURL(a.preview))
    setTitle('')
    setBody('')
    setCategoryId('')
    setAttachments([])
    setError(null)
  }

  function removeAttachment(key: string) {
    setAttachments((list) => {
      const removed = list.find((a) => a.key === key)
      if (removed) URL.revokeObjectURL(removed.preview)
      return list.filter((a) => a.key !== key)
    })
  }

  async function uploadOne(file: File, key: string) {
    const fd = new FormData()
    fd.set('file', await shrinkForUpload(file))
    const result = await uploadPostImage(fd).catch(() => ({ success: false as const, error: 'Upload failed. Try again.' }))
    if (result.success) {
      setAttachments((list) => list.map((a) => (a.key === key ? { ...a, url: result.url } : a)))
    } else {
      setError(result.error)
      removeAttachment(key)
    }
  }

  function addFiles(files: FileList | null) {
    if (!files || files.length === 0) return
    setError(null)
    const room = MAX_POST_MEDIA - attachments.length
    const picked = Array.from(files).slice(0, Math.max(0, room))
    if (files.length > picked.length) setError(`A post can have up to ${MAX_POST_MEDIA} attachments.`)
    const added = picked.map((file) => ({ file, key: crypto.randomUUID(), preview: URL.createObjectURL(file) }))
    setAttachments((list) => [...list, ...added.map(({ key, preview }) => ({ key, preview, url: null }))])
    added.forEach(({ file, key }) => void uploadOne(file, key))
  }

  function submit() {
    setError(null)
    startTransition(async () => {
      const result = await createPost({
        title: title.trim() || undefined,
        body,
        categoryId: categoryId || null,
        media: uploaded,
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

          {attachments.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2" aria-label="Attachments">
              {attachments.map((a) => (
                <li key={a.key} className="relative size-20 overflow-hidden rounded-lg border border-border bg-surface-2">
                  {/* Local blob preview, so it shows before the upload finishes. */}
                  <Image src={a.preview} alt="" fill unoptimized sizes="80px" className="object-cover" />
                  {a.url === null && (
                    <span className="absolute inset-0 grid place-items-center bg-black/50" role="status" aria-label="Uploading">
                      <span className="size-5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => removeAttachment(a.key)}
                    aria-label="Remove attachment"
                    className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-black/70 text-white transition-colors hover:bg-black"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} className="size-3.5" aria-hidden>
                      <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
                    </svg>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {error && <p className="mt-2 text-sm text-danger">{error}</p>}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <div className="flex items-center gap-2">
              <input
                ref={fileInput}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
                multiple
                hidden
                onChange={(e) => {
                  addFiles(e.target.files)
                  e.target.value = ''
                }}
              />
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                disabled={attachments.length >= MAX_POST_MEDIA}
                aria-label="Attach images or GIFs"
                title="Attach images or GIFs"
                className="grid size-9 place-items-center rounded-lg text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg disabled:opacity-40"
              >
                <PaperclipIcon />
              </button>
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
            </div>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={() => setOpen(false)} type="button">
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={submit}
                isLoading={isPending}
                disabled={uploading || (body.trim().length === 0 && uploaded.length === 0)}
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
