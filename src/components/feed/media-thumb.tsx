import Image from 'next/image'
import { isGif, mediaSrc, type PostMediaItem } from '@/lib/post-media'
import { ClipPoster, PlayBadge, VideoPoster } from '@/components/video/embedded-video'

/** A small square preview of one attachment; videos get a play badge. Fills its positioned parent. */
export function MediaThumb({ item, sizes }: { item: PostMediaItem; sizes: string }) {
  if (item.kind === 'image' || item.kind === 'gif') {
    const src = mediaSrc(item)
    return <Image src={src} alt="" fill sizes={sizes} unoptimized={isGif(src)} className="object-cover" />
  }
  return (
    <>
      {item.kind === 'clip' ? <ClipPoster clip={item} sizes={sizes} /> : <VideoPoster video={item} sizes={sizes} />}
      <span className="absolute inset-0 grid place-items-center">
        <PlayBadge size="sm" />
      </span>
    </>
  )
}
