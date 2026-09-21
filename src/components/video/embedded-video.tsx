'use client'

import { useState } from 'react'
import Image from 'next/image'
import { VIDEO_PROVIDER_LABEL, videoEmbedUrl, videoThumbnail, type VideoRef } from '@/lib/about-media'

export function PlayBadge({ size = 'lg' }: { size?: 'sm' | 'lg' }) {
  const box = size === 'lg' ? 'h-14 w-20 rounded-2xl' : 'h-7 w-10 rounded-lg'
  const icon = size === 'lg' ? 'size-7' : 'size-4'
  return (
    <span className={`grid place-items-center bg-black/70 text-white shadow-lg ${box}`}>
      <svg viewBox="0 0 24 24" fill="currentColor" className={icon} aria-hidden>
        <path d="M8 5.5v13l11-6.5z" />
      </svg>
    </span>
  )
}

/** Poster for a video: the host's thumbnail when there is one, else a dark tile. */
export function VideoPoster({ video, sizes, priority = false }: { video: VideoRef; sizes: string; priority?: boolean }) {
  const thumb = videoThumbnail(video)
  return thumb ? (
    <Image src={thumb} alt="" fill sizes={sizes} priority={priority} className="object-cover" />
  ) : (
    <span className="absolute inset-0 bg-gradient-to-br from-surface-3 to-black/80" />
  )
}

/**
 * A linked YouTube/Vimeo/Loom/Wistia video. Shows the poster and only loads the
 * host's player after a click, so a page of videos stays light. Fills its
 * positioned parent (give it an aspect-video box).
 */
export function EmbeddedVideo({ video, title, sizes, priority = false }: {
  video: VideoRef
  title: string
  sizes: string
  priority?: boolean
}) {
  const [playing, setPlaying] = useState(false)
  const provider = VIDEO_PROVIDER_LABEL[video.provider]

  if (playing) {
    return (
      <iframe
        src={videoEmbedUrl(video)}
        title={`${title} (${provider} video)`}
        allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        className="absolute inset-0 h-full w-full"
      />
    )
  }

  return (
    <button
      type="button"
      onClick={() => setPlaying(true)}
      aria-label={`Play ${provider} video`}
      className="group absolute inset-0 grid place-items-center"
    >
      <VideoPoster video={video} sizes={sizes} priority={priority} />
      <span className="relative transition-transform duration-150 group-hover:scale-105">
        <PlayBadge />
      </span>
    </button>
  )
}
