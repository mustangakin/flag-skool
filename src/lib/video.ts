/**
 * Which video containers the classroom can actually play.
 *
 * Playback is a plain <video> element pointed at a signed Storage URL — nothing
 * transcodes on the way in or out — so a container the browser can't decode would
 * upload perfectly and then refuse to play. Checking the filename up front is the
 * only chance to catch that before someone spends a multi-gigabyte upload on it.
 */
export const PLAYABLE_VIDEO_EXTENSIONS = ['mp4', 'm4v', 'webm', 'mov'] as const

export const DEFAULT_VIDEO_EXTENSION = 'mp4'

/**
 * The extension to store a lesson video under, or null when the format isn't
 * playable. A filename with no extension falls back to mp4 rather than failing.
 */
export function videoExtension(fileName: string): string | null {
  const ext = fileName.split('.').pop()?.toLowerCase() ?? ''
  if (!ext || ext === fileName.toLowerCase()) return DEFAULT_VIDEO_EXTENSION
  return (PLAYABLE_VIDEO_EXTENSIONS as readonly string[]).includes(ext) ? ext : null
}
