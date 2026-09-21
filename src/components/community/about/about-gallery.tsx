'use client'

import { useState } from 'react'
import Image from 'next/image'
import { videoEmbedUrl, videoThumbnail, type AboutMediaItem } from '@/lib/about-media'

const PROVIDER_LABEL = { youtube: 'YouTube', vimeo: 'Vimeo', loom: 'Loom', wistia: 'Wistia' } as const

function PlayBadge({ size = 'lg' }: { size?: 'sm' | 'lg' }) {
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
function VideoPoster({ item, sizes, priority = false }: {
  item: Extract<AboutMediaItem, { kind: 'video' }>
  sizes: string
  priority?: boolean
}) {
  const thumb = videoThumbnail(item)
  return thumb ? (
    <Image src={thumb} alt="" fill sizes={sizes} priority={priority} className="object-cover" />
  ) : (
    <span className="absolute inset-0 bg-gradient-to-br from-surface-3 to-black/80" />
  )
}

/** The large 16:9 viewer. Videos show a poster and only load the player on click. */
function Stage({ item, name, isFirst }: { item: AboutMediaItem; name: string; isFirst: boolean }) {
  const [playing, setPlaying] = useState(false)

  if (item.kind === 'image') {
    return (
      <Image
        src={item.url}
        alt={name}
        fill
        priority={isFirst}
        sizes="(min-width: 1024px) 700px, 100vw"
        className="object-cover"
      />
    )
  }

  if (playing) {
    return (
      <iframe
        src={videoEmbedUrl(item)}
        title={`${name} video`}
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
      aria-label={`Play ${PROVIDER_LABEL[item.provider]} video`}
      className="group absolute inset-0 grid place-items-center"
    >
      <VideoPoster item={item} sizes="(min-width: 1024px) 700px, 100vw" priority={isFirst} />
      <span className="relative transition-transform duration-150 group-hover:scale-105">
        <PlayBadge />
      </span>
    </button>
  )
}

/** Skool-style About gallery: one large item plus a strip of thumbnails. */
export function AboutGallery({ media, name }: { media: AboutMediaItem[]; name: string }) {
  const [active, setActive] = useState(0)
  const current = media[active]
  if (!current) return null

  return (
    <div className="space-y-2">
      <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-surface-2">
        {/* key: switching items resets the player, so a video never keeps playing hidden. */}
        <Stage key={active} item={current} name={name} isFirst={active === 0} />
      </div>

      {media.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Gallery">
          {media.map((item, i) => (
            <button
              key={i}
              type="button"
              role="tab"
              aria-selected={i === active}
              aria-label={item.kind === 'image' ? `Image ${i + 1}` : `${PROVIDER_LABEL[item.provider]} video ${i + 1}`}
              onClick={() => setActive(i)}
              className={`relative aspect-square w-[76px] shrink-0 overflow-hidden rounded-lg bg-surface-2 transition ${
                i === active ? 'ring-2 ring-fg ring-offset-2 ring-offset-surface' : 'opacity-80 hover:opacity-100'
              }`}
            >
              {item.kind === 'image' ? (
                <Image src={item.url} alt="" fill sizes="76px" className="object-cover" />
              ) : (
                <>
                  <VideoPoster item={item} sizes="76px" />
                  <span className="absolute inset-0 grid place-items-center">
                    <PlayBadge size="sm" />
                  </span>
                </>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
