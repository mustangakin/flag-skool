import { toVideoRef, type VideoRef } from '@/lib/about-media'

/**
 * Media attached to a feed post (Post.media), in order: photos the member
 * uploaded (📎), GIFs picked from GIPHY (GIF button) and linked videos (video
 * button; stored as provider + id, like the About gallery). Uploads live in the
 * public community-assets bucket under {communityId}/posts/, the same way the
 * About gallery stores its images. GIFs are stored by GIPHY id only and the URL
 * is rebuilt at render time, so a post can never point an image at another site.
 */

export const MAX_POST_MEDIA = 10

export type PostPicture = { kind: 'image'; url: string } | { kind: 'gif'; id: string }
export type PostVideo = { kind: 'video' } & VideoRef
export type PostMediaItem = PostPicture | PostVideo

const GIPHY_ID = /^[A-Za-z0-9]{1,64}$/

export function giphyUrl(id: string): string {
  return `https://media.giphy.com/media/${id}/giphy.gif`
}

/** The URL of a photo or GIF. */
export function mediaSrc(item: PostPicture): string {
  return item.kind === 'gif' ? giphyUrl(item.id) : item.url
}

export function isVideo(item: PostMediaItem): item is PostVideo {
  return item.kind === 'video'
}

/** A list key; the index keeps it unique when the same GIF or video is added twice. */
export function mediaKey(item: PostMediaItem, index: number): string {
  return `${index}:${item.kind === 'video' ? `${item.provider}/${item.videoId}` : mediaSrc(item)}`
}

/** Only a plain file name may follow the post folder: no subfolders, no `..`. */
const FILE_NAME = /^[\w.-]+$/

/** Next's image optimizer would flatten an animated GIF to one frame, so serve those as-is. */
export function isGif(url: string): boolean {
  try {
    return /\.gif$/i.test(new URL(url).pathname)
  } catch {
    return false
  }
}

/** Public URL prefix for images uploaded to this community's posts. */
export function postImagePrefix(communityId: string): string | null {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL
  return base ? `${base.replace(/\/+$/, '')}/storage/v1/object/public/community-assets/${communityId}/posts/` : null
}

function httpsUrl(value: unknown): URL | null {
  if (typeof value !== 'string') return null
  try {
    const url = new URL(value)
    return url.protocol === 'https:' ? url : null
  } catch {
    return null
  }
}

function toItem(raw: unknown): PostMediaItem | null {
  if (typeof raw !== 'object' || raw === null) return null
  const item = raw as Record<string, unknown>
  if (item.kind === 'gif') {
    return typeof item.id === 'string' && GIPHY_ID.test(item.id) ? { kind: 'gif', id: item.id } : null
  }
  if (item.kind === 'video') {
    const video = toVideoRef(item)
    return video ? { kind: 'video', ...video } : null
  }
  if (item.kind !== 'image') return null
  const url = httpsUrl(item.url)
  return url ? { kind: 'image', url: url.href } : null
}

/**
 * Validate the attachments sent with a new post. Images must be ones uploaded
 * to this community's post folder, so a post can't hot-link arbitrary sites.
 */
export function toPostMedia(
  raw: unknown[],
  communityId: string,
): { ok: true; media: PostMediaItem[] } | { ok: false; error: string } {
  if (raw.length > MAX_POST_MEDIA) {
    return { ok: false, error: `A post can have up to ${MAX_POST_MEDIA} attachments.` }
  }
  const prefix = postImagePrefix(communityId)
  const media: PostMediaItem[] = []
  for (const entry of raw) {
    const item = toItem(entry)
    // GIFs and videos are ids, rebuilt into URLs at render time.
    if (item?.kind === 'gif' || item?.kind === 'video') {
      media.push(item)
      continue
    }
    // URL parsing has already resolved any `..`, so the prefix check is exact.
    const rest = item && prefix && item.url.startsWith(prefix) ? item.url.slice(prefix.length) : null
    if (!item || !rest || !FILE_NAME.test(rest)) {
      return { ok: false, error: 'Attachments must be uploaded here.' }
    }
    media.push(item)
  }
  return { ok: true, media }
}

/**
 * Read a post's stored media leniently (bad entries are dropped). Posts from
 * before the media list kept one image in attachment_path; show that instead.
 */
export function parsePostMedia(raw: unknown, legacyImageUrl: string | null): PostMediaItem[] {
  const media = Array.isArray(raw)
    ? raw.map(toItem).filter((m): m is PostMediaItem => m !== null).slice(0, MAX_POST_MEDIA)
    : []
  if (media.length === 0 && legacyImageUrl) return [{ kind: 'image', url: legacyImageUrl }]
  return media
}
