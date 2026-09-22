'use client'

import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import Image from 'next/image'
import { isGif, isPicture, mediaKey, mediaSrc, type PostMediaItem, type PostPicture } from '@/lib/post-media'
import { EmbeddedVideo, UploadedVideo } from '@/components/video/embedded-video'

function fileName(item: PostPicture): string {
  if (item.kind === 'gif') return 'GIF via GIPHY'
  return decodeURIComponent(new URL(item.url).pathname.split('/').pop() ?? 'image')
}

const iconButton =
  'grid size-10 place-items-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white'

function Lightbox({ media, index, onIndex, onClose }: {
  media: PostPicture[]
  index: number
  onIndex: (i: number) => void
  onClose: () => void
}) {
  const item = media[index]
  const src = item ? mediaSrc(item) : ''
  const many = media.length > 1
  const step = useCallback((by: number) => onIndex((index + by + media.length) % media.length), [index, media.length, onIndex])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
      else if (many && e.key === 'ArrowRight') step(1)
      else if (many && e.key === 'ArrowLeft') step(-1)
    }
    document.addEventListener('keydown', onKey)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
    }
  }, [many, onClose, step])

  if (!item) return null

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Attachment viewer"
      className="fixed inset-0 z-[70] flex flex-col bg-black/90"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="flex items-center justify-between gap-3 p-3 sm:p-4">
        <p className="min-w-0 truncate text-sm font-semibold text-white">
          {many && <span className="mr-2 text-white/60">{index + 1} / {media.length}</span>}
          {fileName(item)}
        </p>
        <div className="flex shrink-0 gap-2">
          <a href={src} target="_blank" rel="noopener noreferrer" aria-label="Open original" className={iconButton}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="size-5" aria-hidden>
              <path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19h14" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </a>
          <button type="button" onClick={onClose} aria-label="Close" className={iconButton}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="size-5" aria-hidden>
              <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </div>

      <div
        className="relative flex min-h-0 flex-1 items-center justify-center px-3 pb-6 sm:px-16"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) onClose()
        }}
      >
        {/* Natural size, capped to the viewport: the lightbox is the one place we show the full image. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="" className="max-h-full max-w-full rounded-lg object-contain shadow-2xl" />
        {many && (
          <>
            <button type="button" onClick={() => step(-1)} aria-label="Previous" className={`${iconButton} absolute left-2 top-1/2 -translate-y-1/2 sm:left-4`}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="size-5" aria-hidden>
                <path d="m15 6-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <button type="button" onClick={() => step(1)} aria-label="Next" className={`${iconButton} absolute right-2 top-1/2 -translate-y-1/2 sm:right-4`}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="size-5" aria-hidden>
                <path d="m9 6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </>
        )}
      </div>
    </div>,
    document.body,
  )
}

/**
 * A post's attachments, Skool style: videos (linked or uploaded) as full-width players, then
 * photos and GIFs as square tiles that open the viewer.
 */
export function PostMediaGrid({ media, title }: { media: PostMediaItem[]; title: string }) {
  const [open, setOpen] = useState<number | null>(null)
  const close = useCallback(() => setOpen(null), [])
  const pictures = media.filter(isPicture)
  const videos = media.filter((m) => !isPicture(m))
  if (media.length === 0) return null

  return (
    <>
      {videos.map((video, i) => (
        <div key={mediaKey(video, i)} className="relative mt-4 aspect-video w-full overflow-hidden rounded-lg bg-surface-2">
          {video.kind === 'clip' ? (
            <UploadedVideo clip={video} title={title} />
          ) : (
            <EmbeddedVideo video={video} title={title} sizes="(min-width: 768px) 720px, 100vw" priority={i === 0} />
          )}
        </div>
      ))}
      {pictures.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-3">
          {pictures.map((item, i) => (
            <li key={mediaKey(item, i)}>
              <button
                type="button"
                onClick={() => setOpen(i)}
                aria-label={`Open attachment ${i + 1} of ${pictures.length}`}
                className="relative block size-36 overflow-hidden rounded-lg border border-border bg-surface-2 transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent sm:size-48"
              >
                <Image src={mediaSrc(item)} alt="" fill sizes="192px" unoptimized={isGif(mediaSrc(item))} className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {open !== null && <Lightbox media={pictures} index={open} onIndex={setOpen} onClose={close} />}
    </>
  )
}
