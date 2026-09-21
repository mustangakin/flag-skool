'use client'

import { useRef, useState, useTransition } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { createPost, uploadPostImage } from '@/actions/posts'
import { Avatar } from '@/components/ui/avatar'
import { Modal } from '@/components/ui/modal'
import { Button } from '@/components/ui/button'
import { POST_BODY_MAX, POST_TITLE_MAX } from '@/lib/validations/post'
import { giphyUrl, MAX_POST_MEDIA, type PostMediaItem } from '@/lib/post-media'
import { shrinkForUpload } from '@/lib/shrink-image'
import { ComposerToolbar } from '@/components/feed/composer/composer-toolbar'
import { PlayBadge, VideoPoster } from '@/components/video/embedded-video'
import type { VideoRef } from '@/lib/about-media'

/** Photos 📎 accepts. GIFs come from the GIF button instead. */
const PHOTO_TYPES = 'image/png,image/jpeg,image/webp,image/avif'

/**
 * Something attached to the post. Uploads show a local preview and have no
 * item until the upload returns its URL; GIFs and video links are ready immediately.
 */
type Attachment = { key: string; preview: string; item: PostMediaItem | null }

function releasePreview(a: Attachment) {
  if (a.preview.startsWith('blob:')) URL.revokeObjectURL(a.preview)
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
  const photoInput = useRef<HTMLInputElement>(null)
  const gifInput = useRef<HTMLInputElement>(null)
  const bodyRef = useRef<HTMLTextAreaElement>(null)
  const router = useRouter()

  const postable = categories.filter((c) => !c.adminOnly || canPostAdminOnly)

  const uploading = attachments.some((a) => a.item === null)
  const ready = attachments.flatMap((a) => (a.item ? [a.item] : []))
  const isMediaFull = attachments.length >= MAX_POST_MEDIA

  function reset() {
    attachments.forEach(releasePreview)
    setTitle('')
    setBody('')
    setCategoryId('')
    setAttachments([])
    setError(null)
  }

  function removeAttachment(key: string) {
    setAttachments((list) => {
      const removed = list.find((a) => a.key === key)
      if (removed) releasePreview(removed)
      return list.filter((a) => a.key !== key)
    })
  }

  async function uploadOne(file: File, key: string) {
    const fd = new FormData()
    fd.set('file', await shrinkForUpload(file))
    const result = await uploadPostImage(fd).catch(() => ({ success: false as const, error: 'Upload failed. Try again.' }))
    if (result.success) {
      setAttachments((list) => list.map((a) => (a.key === key ? { ...a, item: { kind: 'image', url: result.url } } : a)))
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
    setAttachments((list) => [...list, ...added.map(({ key, preview }) => ({ key, preview, item: null }))])
    added.forEach(({ file, key }) => void uploadOne(file, key))
  }

  function addVideo(video: VideoRef) {
    if (isMediaFull) return
    setAttachments((list) => [...list, { key: crypto.randomUUID(), preview: '', item: { kind: 'video', ...video } }])
  }

  function addGif(id: string) {
    if (isMediaFull) return
    setAttachments((list) => [...list, { key: crypto.randomUUID(), preview: giphyUrl(id), item: { kind: 'gif', id } }])
  }

  /**
   * Insert text at the cursor (or the end), keeping the cursor after it. Links
   * are `spaced` so they don't run into the words around them.
   */
  function insertText(text: string, spaced = false) {
    const el = bodyRef.current
    const start = el?.selectionStart ?? body.length
    const end = el?.selectionEnd ?? body.length
    const before = body.slice(0, start)
    const pad = (edge: string | undefined) => (spaced && edge && !/\s/.test(edge) ? ' ' : '')
    const insert = `${pad(before.at(-1))}${text}${pad(body[end])}`
    const next = (before + insert + body.slice(end)).slice(0, POST_BODY_MAX)
    setBody(next)
    requestAnimationFrame(() => {
      el?.focus()
      const caret = Math.min(start + insert.length, next.length)
      el?.setSelectionRange(caret, caret)
    })
  }

  function submit() {
    setError(null)
    startTransition(async () => {
      const result = await createPost({
        title: title.trim() || undefined,
        body,
        categoryId: categoryId || null,
        media: ready,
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
            ref={bodyRef}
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
                  {a.item?.kind === 'video' ? (
                    <>
                      <VideoPoster video={a.item} sizes="80px" />
                      <span className="absolute inset-0 grid place-items-center">
                        <PlayBadge size="sm" />
                      </span>
                    </>
                  ) : (
                    // Local blob preview, so it shows before the upload finishes.
                    <Image src={a.preview} alt="" fill unoptimized sizes="80px" className="object-cover" />
                  )}
                  {a.item === null && (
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
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <input
                ref={photoInput}
                type="file"
                accept={PHOTO_TYPES}
                multiple
                hidden
                onChange={(e) => {
                  addFiles(e.target.files)
                  e.target.value = ''
                }}
              />
              <input
                ref={gifInput}
                type="file"
                accept="image/gif"
                hidden
                onChange={(e) => {
                  addFiles(e.target.files)
                  e.target.value = ''
                }}
              />
              <ComposerToolbar
                onAttach={() => photoInput.current?.click()}
                onInsert={insertText}
                onAddVideo={addVideo}
                onPickGif={addGif}
                onUploadGif={() => gifInput.current?.click()}
                isMediaFull={isMediaFull}
              />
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
                disabled={uploading || (body.trim().length === 0 && ready.length === 0)}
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
