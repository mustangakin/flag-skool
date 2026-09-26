/**
 * Browser-only helpers for uploading a post video straight to Storage.
 */

const POSTER_MAX_SIDE = 1280
const POSTER_QUALITY = 0.85
const POSTER_TIMEOUT_MS = 8000

/**
 * Grab a frame near the start of a video file as a JPEG, for the feed card and
 * the player's poster. Returns null when the browser can't decode the file
 * (e.g. an HEVC .mov in Chrome); the video still uploads, with a dark tile.
 */
export function capturePoster(file: File): Promise<File | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const video = document.createElement('video')
    let settled = false
    const finish = (poster: File | null) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      video.removeAttribute('src')
      video.load()
      URL.revokeObjectURL(url)
      resolve(poster)
    }
    const timer = setTimeout(() => finish(null), POSTER_TIMEOUT_MS)

    video.muted = true
    video.playsInline = true
    video.preload = 'auto'
    video.onerror = () => finish(null)
    // A frame a little way in is rarely the black fade-in at 0s.
    video.onloadedmetadata = () => {
      video.currentTime = Number.isFinite(video.duration) ? Math.min(1, video.duration / 10) : 0
    }
    video.onseeked = () => {
      const scale = Math.min(1, POSTER_MAX_SIDE / Math.max(video.videoWidth, video.videoHeight))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(video.videoWidth * scale)
      canvas.height = Math.round(video.videoHeight * scale)
      if (canvas.width === 0 || canvas.height === 0) return finish(null)
      canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height)
      canvas.toBlob(
        (blob) => finish(blob ? new File([blob], 'poster.jpg', { type: 'image/jpeg' }) : null),
        'image/jpeg',
        POSTER_QUALITY,
      )
    }
    video.src = url
  })
}

export type UploadOutcome = { ok: true } | { ok: false; error: string; aborted?: boolean }

/** PUT a file to a signed Storage upload URL, reporting progress (0–100). */
export function uploadWithProgress(
  signedUrl: string,
  file: File,
  contentType: string,
  onProgress: (percent: number) => void,
  signal: AbortSignal,
): Promise<UploadOutcome> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest()
    xhr.open('PUT', signedUrl)
    xhr.setRequestHeader('Content-Type', contentType)
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100))
    }
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve({ ok: true })
      // 413: over the post-videos bucket's size limit.
      else if (xhr.status === 413) resolve({ ok: false, error: 'Videos must be under 50 MB.' })
      else resolve({ ok: false, error: 'Video upload failed. Try again.' })
    }
    xhr.onerror = () => resolve({ ok: false, error: 'Network error while uploading the video. Try again.' })
    xhr.onabort = () => resolve({ ok: false, error: 'Upload cancelled.', aborted: true })
    signal.addEventListener('abort', () => xhr.abort(), { once: true })
    xhr.send(file)
  })
}

/** A local video file's length in whole seconds, read from its metadata; null if unreadable. */
export function readVideoDuration(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const video = document.createElement('video')
    const finish = (seconds: number | null) => {
      URL.revokeObjectURL(url)
      resolve(seconds)
    }
    video.preload = 'metadata'
    video.muted = true
    video.onloadedmetadata = () =>
      finish(Number.isFinite(video.duration) && video.duration > 0 ? Math.round(video.duration) : null)
    video.onerror = () => finish(null)
    video.src = url
  })
}

