'use client'

import { useState } from 'react'
import Image from 'next/image'
import { VIDEO_PROVIDER_LABEL, videoEmbedUrl, videoThumbnail, type VideoRef } from '@/lib/about-media'
import type { PostClip } from '@/lib/post-media'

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

/** Poster for a video file a member uploaded: its captured frame, else a dark tile. */
export function ClipPoster({ clip, sizes }: { clip: PostClip; sizes: string }) {
  return clip.poster ? (
    <Image src={clip.poster} alt="" fill sizes={sizes} className="object-cover" />
  ) : (
    <span className="absolute inset-0 bg-gradient-to-br from-surface-3 to-black/80" />
  )
}

/**
 * A video file a member uploaded, in the browser's own player. Only the
 * metadata loads until play is pressed. Fills its positioned parent.
 */
export function UploadedVideo({ clip, title }: { clip: PostClip; title: string }) {
  return (
    <video
      // Without a poster, `#t=0.1` makes browsers show the first frame instead of black.
      src={clip.poster ? clip.url : `${clip.url}#t=0.1`}
      poster={clip.poster ?? undefined}
      controls
      playsInline
      preload={clip.poster ? 'none' : 'metadata'}
      aria-label={`${title} (video)`}
      className="absolute inset-0 h-full w-full bg-black object-contain"
    />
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
