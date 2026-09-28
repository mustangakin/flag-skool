'use client'

import { useRef, useState, useTransition } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { uploadCommunityAsset } from '@/actions/admin/community-settings'
import { saveAboutPage } from '@/actions/admin/community-about'
import { Button } from '@/components/ui/button'
import { shrinkForUpload } from '@/lib/shrink-image'
import {
  ABOUT_DESCRIPTION_MAX,
  MAX_ABOUT_MEDIA,
  parseVideoUrl,
  videoThumbnail,
  type AboutMediaItem,
} from '@/lib/about-media'
import { fieldControlClasses } from '@/components/ui/field'
import { ChevronLeft, ChevronRight, Play, X } from 'lucide-react'

type AboutEditorProps = {
  media: AboutMediaItem[]
  description: string
  /** Called with what was saved, so the view shows it before the refresh lands. */
  onSaved: (saved: { media: AboutMediaItem[]; description: string }) => void
  onCancel: () => void
}

/** Move one item left/right, returning a new array (never mutates). */
function moved<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length) return list
  const next = [...list]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item as T)
  return next
}

function MediaTile({ item }: { item: AboutMediaItem }) {
  const thumb = item.kind === 'image' ? item.url : videoThumbnail(item)
  return (
    <>
      {thumb ? (
        <Image src={thumb} alt="" fill sizes="120px" className="object-cover" />
      ) : (
        <span className="absolute inset-0 grid place-items-center bg-surface-3 text-caption font-medium capitalize text-fg-muted">
          {item.kind === 'video' ? item.provider : ''}
        </span>
      )}
      {item.kind === 'video' && (
        <span className="absolute left-1.5 top-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-white">
          <Play size={10} aria-hidden className="mr-0.5 inline fill-current" />
          Video
        </span>
      )}
    </>
  )
}

const tileButton =
  'grid size-6 place-items-center rounded-md bg-black/70 text-xs text-white transition hover:bg-black disabled:opacity-30'

/** Admin edit mode for the About page: gallery (images + video links) and description. */
export function AboutEditor({ media: initialMedia, description: initialDescription, onSaved, onCancel }: AboutEditorProps) {
  const router = useRouter()
  const fileRef = useRef<HTMLInputElement>(null)
  const [media, setMedia] = useState(initialMedia)
  const [description, setDescription] = useState(initialDescription)
  const [videoLink, setVideoLink] = useState('')
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saving, startSaving] = useTransition()

  const full = media.length >= MAX_ABOUT_MEDIA

  async function handleFiles(files: FileList | null) {
    if (!files?.length) return
    setError(null)
    setUploading(true)
    // One at a time, in order, and never past the gallery limit.
    const room = MAX_ABOUT_MEDIA - media.length
    const added: AboutMediaItem[] = []
    try {
      for (const file of Array.from(files).slice(0, room)) {
        const fd = new FormData()
        fd.set('file', await shrinkForUpload(file))
        fd.set('kind', 'gallery')
        const result = await uploadCommunityAsset(fd)
        if (!result.success) {
          setError(result.error)
          break
        }
        added.push({ kind: 'image', url: result.url })
      }
    } catch {
      setError('Upload failed. Check your connection and try again.')
    }
    setMedia((current) => [...current, ...added].slice(0, MAX_ABOUT_MEDIA))
    setUploading(false)
    if (fileRef.current) fileRef.current.value = ''
  }

  function addVideo() {
    const video = parseVideoUrl(videoLink)
    if (!video) {
      setError('Paste a YouTube, Vimeo, Loom or Wistia link.')
      return
    }
    setError(null)
    setMedia((current) => [...current, { kind: 'video', ...video }])
    setVideoLink('')
  }

  function save() {
    setError(null)
    startSaving(async () => {
      const result = await saveAboutPage({ description, media })
      if (!result.success) {
        setError(result.error)
        return
      }
      onSaved({ media, description: description.trim() })
      router.refresh()
    })
  }

  return (
    <div className="space-y-6">
      <section aria-labelledby="about-media-heading" className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 id="about-media-heading" className="text-sm font-semibold text-fg">
            Images &amp; videos
          </h2>
          <span className="text-xs text-fg-subtle">
            {media.length}/{MAX_ABOUT_MEDIA} · the first one shows large
          </span>
        </div>

        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {media.map((item, i) => (
            <li key={`${i}-${item.kind === 'image' ? item.url : item.videoId}`} className="relative aspect-square overflow-hidden rounded-lg bg-surface-2">
              <MediaTile item={item} />
              <div className="absolute inset-x-1.5 bottom-1.5 flex justify-between">
                <span className="flex gap-1">
                  <button type="button" className={tileButton} disabled={i === 0} onClick={() => setMedia(moved(media, i, i - 1))} aria-label="Move earlier">
                    <ChevronLeft size={14} aria-hidden />
                  </button>
                  <button type="button" className={tileButton} disabled={i === media.length - 1} onClick={() => setMedia(moved(media, i, i + 1))} aria-label="Move later">
                    <ChevronRight size={14} aria-hidden />
                  </button>
                </span>
                <button type="button" className={tileButton} onClick={() => setMedia(media.filter((_, j) => j !== i))} aria-label="Remove">
                  <X size={14} aria-hidden />
                </button>
              </div>
            </li>
          ))}
          {!full && (
            <li>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="grid aspect-square w-full place-items-center rounded-lg border border-dashed border-border-strong bg-surface-2 text-xs font-semibold text-link transition-colors hover:bg-surface-3 disabled:opacity-60"
              >
                {uploading ? 'Uploading…' : '+ Image'}
              </button>
            </li>
          )}
        </ul>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => handleFiles(e.target.files)}
        />

        {!full && (
          <div className="flex flex-col gap-2 sm:flex-row">
            <label htmlFor="about-video-link" className="sr-only">
              Video link
            </label>
            <input
              id="about-video-link"
              type="url"
              inputMode="url"
              value={videoLink}
              onChange={(e) => setVideoLink(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  addVideo()
                }
              }}
              placeholder="Paste a YouTube, Vimeo, Loom or Wistia link"
              className={`${fieldControlClasses} h-10 min-w-0 flex-1 px-3 md:text-sm`}
            />
            <Button type="button" variant="secondary" size="md" onClick={addVideo} disabled={!videoLink.trim()}>
              Add video
            </Button>
          </div>
        )}
      </section>

      <section className="space-y-2">
        <label htmlFor="about-description" className="text-sm font-semibold text-fg">
          Description
        </label>
        <textarea
          id="about-description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={ABOUT_DESCRIPTION_MAX}
          rows={10}
          placeholder="What is this group about, and what will members get out of it?"
          className={`${fieldControlClasses} w-full resize-y px-4 py-3 leading-relaxed md:text-sm`}
        />
        <p className="text-right text-xs text-fg-subtle">
          {description.length.toLocaleString()}/{ABOUT_DESCRIPTION_MAX.toLocaleString()}
        </p>
      </section>

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button type="button" onClick={save} isLoading={saving} disabled={uploading}>
          Save
        </Button>
      </div>
    </div>
  )
}
