/**
 * Media attached to a feed post (Post.media): images and GIFs uploaded by the
 * member, stored in order. Uploads live in the public community-assets bucket
 * under {communityId}/posts/, the same way the About gallery stores its images.
 */

export const MAX_POST_MEDIA = 10

export type PostMediaItem = { kind: 'image'; url: string }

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

function toImage(raw: unknown): PostMediaItem | null {
  if (typeof raw !== 'object' || raw === null) return null
  const item = raw as Record<string, unknown>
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
    const item = toImage(entry)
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
    ? raw.map(toImage).filter((m): m is PostMediaItem => m !== null).slice(0, MAX_POST_MEDIA)
    : []
  if (media.length === 0 && legacyImageUrl) return [{ kind: 'image', url: legacyImageUrl }]
  return media
}
