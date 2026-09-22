'use client'

import { useState } from 'react'
import Image from 'next/image'
import { VIDEO_PROVIDER_LABEL, type AboutMediaItem } from '@/lib/about-media'
import { EmbeddedVideo, PlayBadge, VideoPoster } from '@/components/video/embedded-video'

const STAGE_SIZES = '(min-width: 1024px) 700px, 100vw'

/** The large 16:9 viewer. Videos show a poster and only load the player on click. */
function Stage({ item, name, isFirst }: { item: AboutMediaItem; name: string; isFirst: boolean }) {
  if (item.kind === 'image') {
    return <Image src={item.url} alt={name} fill priority={isFirst} sizes={STAGE_SIZES} className="object-cover" />
  }
  return <EmbeddedVideo video={item} title={name} sizes={STAGE_SIZES} priority={isFirst} />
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
              aria-label={item.kind === 'image' ? `Image ${i + 1}` : `${VIDEO_PROVIDER_LABEL[item.provider]} video ${i + 1}`}
              onClick={() => setActive(i)}
              className={`relative aspect-square w-[76px] shrink-0 overflow-hidden rounded-lg bg-surface-2 transition ${
                i === active ? 'ring-2 ring-fg ring-offset-2 ring-offset-surface' : 'opacity-80 hover:opacity-100'
              }`}
            >
              {item.kind === 'image' ? (
                <Image src={item.url} alt="" fill sizes="76px" className="object-cover" />
              ) : (
                <>
                  <VideoPoster video={item} sizes="76px" />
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
