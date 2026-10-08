'use client'

import { useRef, useState, useTransition } from 'react'
import { CohostVisibility } from '@/components/agent/cohost-visibility'
import type { CohostClientConfig } from '@/actions/agent'
import { MentionTextarea } from '@/components/feed/mention-textarea'
import Image from 'next/image'
import { Plus, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { createPost, getPostVideoUploadUrl, uploadPostImage } from '@/actions/posts'
import { Avatar } from '@/components/ui/avatar'
import { Modal } from '@/components/ui/modal'
import { Button } from '@/components/ui/button'
import { POST_BODY_MAX, POST_TITLE_MAX, POLL_OPTION_MAX, POLL_OPTIONS_MIN, POLL_OPTIONS_MAX } from '@/lib/validations/post'
import { giphyUrl, MAX_POST_MEDIA, MAX_POST_VIDEO_BYTES, type PostMediaItem } from '@/lib/post-media'
import { shrinkForUpload } from '@/lib/shrink-image'
import { ComposerToolbar } from '@/components/feed/composer/composer-toolbar'
import { PlayBadge } from '@/components/video/embedded-video'
import { MediaThumb } from '@/components/feed/media-thumb'
import { capturePoster, uploadWithProgress } from '@/lib/video-upload'
import type { VideoRef } from '@/lib/about-media'
import { fieldControlClasses } from '@/components/ui/field'

/** Photos 📎 accepts. GIFs come from the GIF button instead. */
const PHOTO_TYPES = 'image/png,image/jpeg,image/webp,image/avif'
/** Video files members can upload (the formats lessons accept too). */
const VIDEO_TYPES = 'video/mp4,video/quicktime,video/webm,.mp4,.mov,.m4v,.webm'

function isVideoFile(file: File): boolean {
  return file.type.startsWith('video/') || /\.(mp4|mov|m4v|webm)$/i.test(file.name)
}

/**
 * Something attached to the post. Uploads show a local preview and have no
 * item until the upload returns its URL; GIFs and video links are ready
 * immediately. Video uploads also report `progress` (0–100).
 */
type Attachment = { key: string; preview: string; item: PostMediaItem | null; progress?: number }

function releasePreview(a: Attachment) {
  if (a.preview.startsWith('blob:')) URL.revokeObjectURL(a.preview)
}

export type ComposerCategory = { id: string; name: string; emoji: string | null; adminOnly: boolean }

type PostComposerProps = {
  author: { name: string; avatarUrl: string | null; level: number }
  categories: ComposerCategory[]
  canPostAdminOnly: boolean
  /** Co-Host settings; undefined or disabled hides the answer control. */
  cohost?: CohostClientConfig
}

export function PostComposer({ author, categories, canPostAdminOnly, cohost }: PostComposerProps) {
  const [cohostVisibility, setCohostVisibility] = useState<'private' | 'public'>(cohost?.defaultVisibility ?? 'private')
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [categoryId, setCategoryId] = useState<string>('')
  const [attachments, setAttachments] = useState<Attachment[]>([])
  const [showPoll, setShowPoll] = useState(false)
  const [pollOptions, setPollOptions] = useState<string[]>(['', ''])
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const photoInput = useRef<HTMLInputElement>(null)
  const gifInput = useRef<HTMLInputElement>(null)
  const videoInput = useRef<HTMLInputElement>(null)
  /** In-flight video uploads, so removing one (or closing the composer) cancels it. */
  const videoUploads = useRef(new Map<string, AbortController>())
  const bodyRef = useRef<HTMLTextAreaElement>(null)
  const router = useRouter()

  const postable = categories.filter((c) => !c.adminOnly || canPostAdminOnly)

  const uploading = attachments.some((a) => a.item === null)
  const ready = attachments.flatMap((a) => (a.item ? [a.item] : []))
  const isMediaFull = attachments.length >= MAX_POST_MEDIA

  function reset() {
    videoUploads.current.forEach((c) => c.abort())
    attachments.forEach(releasePreview)
    setTitle('')
    setBody('')
    setCategoryId('')
    setAttachments([])
    setShowPoll(false)
    setPollOptions(['', ''])
    setError(null)
  }

  function patchAttachment(key: string, patch: Partial<Attachment>) {
    setAttachments((list) => list.map((a) => (a.key === key ? { ...a, ...patch } : a)))
  }

  function removeAttachment(key: string) {
    videoUploads.current.get(key)?.abort()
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
      patchAttachment(key, { item: { kind: 'image', url: result.url } })
    } else {
      setError(result.error)
      removeAttachment(key)
    }
  }

  /** The poster is best effort: without one the video shows a dark tile. */
  async function uploadPoster(file: File, key: string): Promise<string | null> {
    const poster = await capturePoster(file)
    if (!poster) return null
    patchAttachment(key, { preview: URL.createObjectURL(poster) })
    const fd = new FormData()
    fd.set('file', poster)
    const result = await uploadPostImage(fd).catch(() => null)
    return result?.success ? result.url : null
  }

  async function uploadVideo(file: File, key: string) {
    const fail = (message: string) => {
      setError(message)
      removeAttachment(key)
    }
    const ticket = await getPostVideoUploadUrl({ name: file.name, size: file.size }).catch(() => null)
    if (!ticket?.success) return fail(ticket?.error ?? 'Video upload failed. Try again.')

    const controller = new AbortController()
    videoUploads.current.set(key, controller)
    const [poster, outcome] = await Promise.all([
      uploadPoster(file, key),
      uploadWithProgress(ticket.signedUrl, file, ticket.contentType, (progress) => patchAttachment(key, { progress }), controller.signal),
    ])
    videoUploads.current.delete(key)
    if (!outcome.ok) {
      if (!outcome.aborted) fail(outcome.error)
      return
    }
    patchAttachment(key, { item: { kind: 'clip', url: ticket.url, poster } })
  }

  function addFiles(files: FileList | null) {
    if (!files || files.length === 0) return
    setError(null)
    const room = MAX_POST_MEDIA - attachments.length
    const all = Array.from(files)
    const tooBig = all.filter((f) => isVideoFile(f) && f.size > MAX_POST_VIDEO_BYTES)
    const picked = all.filter((f) => !tooBig.includes(f)).slice(0, Math.max(0, room))
    if (tooBig.length > 0) setError('Videos must be under 50 MB. Longer videos work well as a YouTube or Loom link.')
    else if (all.length > picked.length) setError(`A post can have up to ${MAX_POST_MEDIA} attachments.`)

    const added = picked.map((file) => {
      const isVideo = isVideoFile(file)
      return { file, isVideo, key: crypto.randomUUID(), preview: isVideo ? '' : URL.createObjectURL(file) }
    })
    setAttachments((list) => [
      ...list,
      ...added.map(({ key, preview, isVideo }) => ({ key, preview, item: null, progress: isVideo ? 0 : undefined })),
    ])
    added.forEach(({ file, key, isVideo }) => void (isVideo ? uploadVideo(file, key) : uploadOne(file, key)))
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

  function togglePoll() {
    setShowPoll((active) => {
      if (!active) {
        setPollOptions(['', ''])
      }
      return !active
    })
  }

  function updatePollOption(index: number, value: string) {
    setPollOptions((opts) => opts.map((o, i) => (i === index ? value.slice(0, POLL_OPTION_MAX) : o)))
  }

  function addPollOption() {
    if (pollOptions.length < POLL_OPTIONS_MAX) {
      setPollOptions((opts) => [...opts, ''])
    }
  }

  function removePollOption(index: number) {
    if (pollOptions.length > POLL_OPTIONS_MIN) {
      setPollOptions((opts) => opts.filter((_, i) => i !== index))
    }
  }

  function submit() {
    setError(null)
    const cleanedPollOptions = showPoll ? pollOptions.map((o) => o.trim()).filter(Boolean) : []
    if (showPoll && cleanedPollOptions.length < POLL_OPTIONS_MIN) {
      setError(`Please provide at least ${POLL_OPTIONS_MIN} options for your poll.`)
      return
    }

    const pollPayload = showPoll && cleanedPollOptions.length >= POLL_OPTIONS_MIN
      ? { options: cleanedPollOptions }
      : undefined

    startTransition(async () => {
      const result = await createPost({
        title: title.trim() || undefined,
        body,
        categoryId: categoryId || null,
        media: ready,
        poll: pollPayload,
      }, { cohostVisibility })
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
        className="flex min-h-16 w-full items-center gap-3 rounded-card border border-border bg-surface px-4 py-3 text-left transition-colors hover:border-border-strong"
      >
        <Avatar src={author.avatarUrl} name={author.name} size="md" level={author.level} />
        <span className="text-fg-subtle">Write something…</span>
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
          <MentionTextarea
            ref={bodyRef}
            value={body}
            onValueChange={setBody}
            maxLength={POST_BODY_MAX}
            placeholder="Write something..."
            rows={6}
            className="w-full resize-y bg-transparent text-sm text-fg placeholder:text-fg-subtle focus:outline-none"
          />
          <CohostVisibility cohost={cohost} text={`${title}\n${body}`} value={cohostVisibility} onChange={setCohostVisibility} />

          {attachments.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2" aria-label="Attachments">
              {attachments.map((a) => (
                <li key={a.key} className="relative size-20 overflow-hidden rounded-lg border border-border bg-surface-2">
                  {a.item && (a.item.kind === 'video' || a.item.kind === 'clip') ? (
                    <MediaThumb item={a.item} sizes="80px" />
                  ) : a.preview ? (
                    // Local blob preview, so it shows before the upload finishes.
                    <Image src={a.preview} alt="" fill unoptimized sizes="80px" className="object-cover" />
                  ) : (
                    <span className="absolute inset-0 grid place-items-center bg-black">
                      <PlayBadge size="sm" />
                    </span>
                  )}
                  {a.item === null && (
                    <span className="absolute inset-0 grid place-items-center bg-black/50" role="status" aria-label="Uploading">
                      {a.progress === undefined ? (
                        <span className="size-5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                      ) : (
                        <span className="text-xs font-bold tabular-nums text-white">{a.progress}%</span>
                      )}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => removeAttachment(a.key)}
                    aria-label="Remove attachment"
                    className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-black/70 text-white transition-colors hover:bg-black"
                  >
                    <X size={14} aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {showPoll && (
            <div className="mt-4 rounded-card border border-border p-4">
              <div className="flex items-center justify-between pb-2">
                <span className="text-sm font-semibold text-fg">Poll options</span>
                <button
                  type="button"
                  onClick={() => setShowPoll(false)}
                  className="text-xs font-medium text-fg-muted hover:text-danger"
                >
                  Remove poll
                </button>
              </div>
              <div className="space-y-2">
                {pollOptions.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      value={opt}
                      onChange={(e) => updatePollOption(idx, e.target.value)}
                      placeholder={`Option ${idx + 1}`}
                      maxLength={POLL_OPTION_MAX}
                      className={`${fieldControlClasses} h-10 w-full px-3 md:text-sm`}
                    />
                    {pollOptions.length > POLL_OPTIONS_MIN && (
                      <button
                        type="button"
                        onClick={() => removePollOption(idx)}
                        aria-label={`Remove option ${idx + 1}`}
                        className="grid size-9 shrink-0 place-items-center rounded-lg text-fg-muted hover:bg-surface hover:text-danger"
                      >
                        <X size={16} aria-hidden />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              {pollOptions.length < POLL_OPTIONS_MAX && (
                <button
                  type="button"
                  onClick={addPollOption}
                  className="mt-3 inline-flex min-h-9 items-center gap-1.5 text-sm font-semibold text-fg-muted hover:text-fg"
                >
                  <Plus size={16} aria-hidden />
                  Add option
                </button>
              )}
            </div>
          )}

          {error && <p className="mt-2 text-sm text-danger">{error}</p>}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <input
                ref={photoInput}
                type="file"
                accept={`${PHOTO_TYPES},${VIDEO_TYPES}`}
                multiple
                hidden
                onChange={(e) => {
                  addFiles(e.target.files)
                  e.target.value = ''
                }}
              />
              <input
                ref={videoInput}
                type="file"
                accept={VIDEO_TYPES}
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
                onUploadVideo={() => videoInput.current?.click()}
                onPickGif={addGif}
                onUploadGif={() => gifInput.current?.click()}
                onTogglePoll={togglePoll}
                isPollActive={showPoll}
                isMediaFull={isMediaFull}
              />
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                aria-label="Category"
                className={`${fieldControlClasses} h-9 px-3 md:text-sm`}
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
                disabled={
                  uploading ||
                  (body.trim().length === 0 &&
                    ready.length === 0 &&
                    (!showPoll || pollOptions.map((o) => o.trim()).filter(Boolean).length < POLL_OPTIONS_MIN))
                }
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
