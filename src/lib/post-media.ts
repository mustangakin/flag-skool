import { toVideoRef, type VideoRef } from '@/lib/about-media'
import { PLAYABLE_VIDEO_EXTENSIONS } from '@/lib/video'

/**
 * Media attached to a feed post (Post.media), in order: photos the member
 * uploaded (📎), GIFs picked from GIPHY (GIF button) and linked videos (video
 * button; stored as provider + id, like the About gallery). Uploads live in the
 * public community-assets bucket under {communityId}/posts/, the same way the
 * About gallery stores its images. GIFs are stored by GIPHY id only and the URL
 * is rebuilt at render time, so a post can never point an image at another site.
 * Videos members upload themselves ("clips") go to the public post-videos
 * bucket under {communityId}/, with a poster frame stored beside the photos.
 */

export const MAX_POST_MEDIA = 10

export type PostPicture = { kind: 'image'; url: string } | { kind: 'gif'; id: string }
export type PostVideo = { kind: 'video' } & VideoRef
/** A video file a member uploaded, played with a plain <video>. */
export type PostClip = { kind: 'clip'; url: string; poster: string | null }
export type PostMediaItem = PostPicture | PostVideo | PostClip

/** Largest video a member can upload; the post-videos bucket enforces the same limit. */
export const MAX_POST_VIDEO_BYTES = 50 * 1024 * 1024
export const POST_VIDEO_BUCKET = 'post-videos'

const GIPHY_ID = /^[A-Za-z0-9]{1,64}$/

export function giphyUrl(id: string): string {
  return `https://media.giphy.com/media/${id}/giphy.gif`
}

/** The URL of a photo or GIF. */
export function mediaSrc(item: PostPicture): string {
  return item.kind === 'gif' ? giphyUrl(item.id) : item.url
}

export function isPicture(item: PostMediaItem): item is PostPicture {
  return item.kind === 'image' || item.kind === 'gif'
}

/** A list key; the index keeps it unique when the same GIF or video is added twice. */
export function mediaKey(item: PostMediaItem, index: number): string {
  if (item.kind === 'video') return `${index}:${item.provider}/${item.videoId}`
  return `${index}:${item.kind === 'clip' ? item.url : mediaSrc(item)}`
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

function publicStorageUrl(path: string): string | null {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL
  return base ? `${base.replace(/\/+$/, '')}/storage/v1/object/public/${path}` : null
}

/** Public URL prefix for images uploaded to this community's posts. */
export function postImagePrefix(communityId: string): string | null {
  return publicStorageUrl(`community-assets/${communityId}/posts/`)
}

/** Public URL prefix for videos uploaded to this community's posts. */
export function postVideoPrefix(communityId: string): string | null {
  return publicStorageUrl(`${POST_VIDEO_BUCKET}/${communityId}/`)
}

/** True when `url` is a plain file directly inside `prefix` (URL parsing has already resolved any `..`). */
function isFileIn(url: string, prefix: string | null): boolean {
  return !!prefix && url.startsWith(prefix) && FILE_NAME.test(url.slice(prefix.length))
}

const PLAYABLE_VIDEO = new RegExp(`\\.(${PLAYABLE_VIDEO_EXTENSIONS.join('|')})$`, 'i')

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
  if (item.kind === 'clip') {
    const url = httpsUrl(item.url)
    const poster = item.poster == null ? null : httpsUrl(item.poster)
    if (!url || (poster === null && item.poster != null)) return null
    return { kind: 'clip', url: url.href, poster: poster?.href ?? null }
  }
  if (item.kind !== 'image') return null
  const url = httpsUrl(item.url)
  return url ? { kind: 'image', url: url.href } : null
}

/** An uploaded photo or video must sit in this community's own post folders. */
function isOwnUpload(item: PostPicture | PostClip, communityId: string): boolean {
  if (item.kind === 'gif') return true
  const images = postImagePrefix(communityId)
  if (item.kind === 'image') return isFileIn(item.url, images)
  return (
    isFileIn(item.url, postVideoPrefix(communityId)) &&
    PLAYABLE_VIDEO.test(item.url) &&
    (item.poster === null || isFileIn(item.poster, images))
  )
}

/**
 * Validate the attachments sent with a new post. Photos and video files must be
 * ones uploaded to this community's post folders, so a post can't hot-link
 * arbitrary sites.
 */
export function toPostMedia(
  raw: unknown[],
  communityId: string,
): { ok: true; media: PostMediaItem[] } | { ok: false; error: string } {
  if (raw.length > MAX_POST_MEDIA) {
    return { ok: false, error: `A post can have up to ${MAX_POST_MEDIA} attachments.` }
  }
  const media: PostMediaItem[] = []
  for (const entry of raw) {
    const item = toItem(entry)
    // GIFs and linked videos are ids, rebuilt into URLs at render time.
    if (!item || (item.kind !== 'video' && !isOwnUpload(item, communityId))) {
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
