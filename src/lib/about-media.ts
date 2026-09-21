/**
 * The About page media gallery (Community.gallery_media): uploaded images plus
 * linked videos from the four hosts Skool supports — YouTube, Vimeo, Loom and
 * Wistia.
 *
 * Videos are stored as { provider, videoId } rather than the pasted URL, and the
 * iframe src is rebuilt from that at render time. That keeps an admin (or a
 * tampered request) from ever pointing an iframe at an arbitrary site.
 */

export const MAX_ABOUT_MEDIA = 10
export const ABOUT_DESCRIPTION_MAX = 5000

export const VIDEO_PROVIDERS = ['youtube', 'vimeo', 'loom', 'wistia'] as const
export type VideoProvider = (typeof VIDEO_PROVIDERS)[number]

export type VideoRef = { provider: VideoProvider; videoId: string; hash?: string }

export const VIDEO_PROVIDER_LABEL: Record<VideoProvider, string> = {
  youtube: 'YouTube',
  vimeo: 'Vimeo',
  loom: 'Loom',
  wistia: 'Wistia',
}

export type AboutMediaItem =
  | { kind: 'image'; url: string }
  | ({ kind: 'video' } & VideoRef)

const ID_PATTERNS: Record<VideoProvider, RegExp> = {
  youtube: /^[A-Za-z0-9_-]{11}$/,
  vimeo: /^\d{1,12}$/,
  loom: /^[a-f0-9]{32}$/,
  wistia: /^[a-z0-9]{10}$/,
}
const VIMEO_HASH = /^[a-f0-9]{6,20}$/

/** True when `host` is `domain` or one of its subdomains (not a lookalike suffix). */
function isHost(host: string, domain: string): boolean {
  return host === domain || host.endsWith(`.${domain}`)
}

function ref(provider: VideoProvider, videoId: string | undefined, hash?: string | null): VideoRef | null {
  if (!videoId || !ID_PATTERNS[provider].test(videoId)) return null
  if (hash && VIMEO_HASH.test(hash)) return { provider, videoId, hash }
  return { provider, videoId }
}

/** Parse a pasted share link into a video reference, or null if it isn't one we can embed. */
export function parseVideoUrl(input: string): VideoRef | null {
  const trimmed = input.trim()
  if (!trimmed) return null
  let url: URL
  try {
    url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`)
  } catch {
    return null
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null

  const host = url.hostname.toLowerCase()
  const parts = url.pathname.split('/').filter(Boolean)

  if (host === 'youtu.be') return ref('youtube', parts[0])
  if (isHost(host, 'youtube.com') || isHost(host, 'youtube-nocookie.com')) {
    if (parts[0] === 'watch') return ref('youtube', url.searchParams.get('v') ?? undefined)
    if (['shorts', 'embed', 'live', 'v'].includes(parts[0] ?? '')) return ref('youtube', parts[1])
    return null
  }
  if (isHost(host, 'vimeo.com')) {
    // vimeo.com/{id}[/{hash}] or player.vimeo.com/video/{id}?h={hash}
    const [id, maybeHash] = parts[0] === 'video' ? [parts[1], url.searchParams.get('h')] : [parts[0], parts[1]]
    return ref('vimeo', id, maybeHash)
  }
  if (isHost(host, 'loom.com')) {
    return parts[0] === 'share' || parts[0] === 'embed' ? ref('loom', parts[1]) : null
  }
  if (isHost(host, 'wistia.com') || isHost(host, 'wistia.net')) {
    const i = parts.findIndex((p) => p === 'medias' || p === 'iframe')
    return i >= 0 ? ref('wistia', parts[i + 1]) : null
  }
  return null
}

/** The iframe src for a stored video (autoplays: it only loads after a click). */
export function videoEmbedUrl(video: VideoRef): string {
  switch (video.provider) {
    case 'youtube':
      return `https://www.youtube-nocookie.com/embed/${video.videoId}?autoplay=1&rel=0`
    case 'vimeo':
      return `https://player.vimeo.com/video/${video.videoId}?autoplay=1${video.hash ? `&h=${video.hash}` : ''}`
    case 'loom':
      return `https://www.loom.com/embed/${video.videoId}?autoplay=1`
    case 'wistia':
      return `https://fast.wistia.net/embed/iframe/${video.videoId}?autoPlay=true`
  }
}

/** A poster image for the video, where the host exposes one without an API call. */
export function videoThumbnail(video: VideoRef): string | null {
  return video.provider === 'youtube' ? `https://i.ytimg.com/vi/${video.videoId}/hqdefault.jpg` : null
}

function isHttpsUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false
  try {
    return new URL(value).protocol === 'https:'
  } catch {
    return false
  }
}

/**
 * Validate a stored or submitted video ({ provider, videoId, hash? }). Only those
 * fields are kept, so no pasted URL survives into the iframe src.
 */
export function toVideoRef(item: Record<string, unknown>): VideoRef | null {
  if (!VIDEO_PROVIDERS.includes(item.provider as VideoProvider)) return null
  return ref(
    item.provider as VideoProvider,
    typeof item.videoId === 'string' ? item.videoId : undefined,
    typeof item.hash === 'string' ? item.hash : null,
  )
}

/** Validate one untrusted item (from the DB column or a save request). */
export function toAboutMediaItem(raw: unknown): AboutMediaItem | null {
  if (typeof raw !== 'object' || raw === null) return null
  const item = raw as Record<string, unknown>
  if (item.kind === 'image') return isHttpsUrl(item.url) ? { kind: 'image', url: item.url } : null
  if (item.kind === 'video') {
    const video = toVideoRef(item)
    return video ? { kind: 'video', ...video } : null
  }
  return null
}

/** Read the gallery column leniently: bad entries are dropped, never thrown. */
export function parseAboutMedia(raw: unknown): AboutMediaItem[] {
  if (!Array.isArray(raw)) return []
  return raw
    .map(toAboutMediaItem)
    .filter((m): m is AboutMediaItem => m !== null)
    .slice(0, MAX_ABOUT_MEDIA)
}

/** The long About description (about_json.description), if one was written. */
export function parseAboutDescription(raw: unknown): string | null {
  if (typeof raw !== 'object' || raw === null) return null
  const text = (raw as Record<string, unknown>).description
  return typeof text === 'string' && text.trim() ? text : null
}
