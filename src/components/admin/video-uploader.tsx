'use client'

import { useRef, useState } from 'react'
import { getSignedVideoUploadUrl, saveVideoPath } from '@/actions/lessons'
import { Button } from '@/components/ui/button'
import { CircleCheck } from 'lucide-react'

type VideoUploaderProps = {
  lessonId: string
  hasVideo: boolean
  onUploadComplete: () => void
}

type UploadState = 'idle' | 'signing' | 'uploading' | 'saving' | 'done' | 'error'

/**
 * Reads the video's length from the file itself, so the lesson can store it.
 * Resolves null rather than rejecting — a missing duration is not worth failing
 * an otherwise good upload over.
 */
function readDuration(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const probe = document.createElement('video')
    const done = (value: number | null) => {
      URL.revokeObjectURL(url)
      resolve(value)
    }
    probe.preload = 'metadata'
    probe.onloadedmetadata = () => done(Number.isFinite(probe.duration) ? probe.duration : null)
    probe.onerror = () => done(null)
    probe.src = url
  })
}

export function VideoUploader({ lessonId, hasVideo, onUploadComplete }: VideoUploaderProps) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [state, setState] = useState<UploadState>('idle')
  const [progress, setProgress] = useState(0)
  const [errorMsg, setErrorMsg] = useState('')

  const fail = (msg: string) => {
    setErrorMsg(msg)
    setState('error')
  }

  const handleUpload = async () => {
    const file = fileRef.current?.files?.[0]
    if (!file) return

    setErrorMsg('')
    setState('signing')

    // Step 1 — get signed upload URL from server. The filename goes along so the
    // stored object keeps its real extension and an unplayable container is
    // rejected before we spend the upload.
    const result = await getSignedVideoUploadUrl(lessonId, file.name)
    if ('error' in result) {
      fail(result.error)
      return
    }

    const { signedUrl, path } = result

    // Read the length before uploading — the object URL is local, so this is cheap.
    const durationSeconds = await readDuration(file)

    setState('uploading')
    setProgress(0)

    // Step 2 — upload directly to Supabase Storage with XHR for progress tracking.
    // Going straight to Storage is what keeps large lessons clear of the 4.5 MB
    // request body limit on our own server.
    const uploaded = await new Promise<true | string>((resolve) => {
      const xhr = new XMLHttpRequest()
      xhr.open('PUT', signedUrl)
      xhr.setRequestHeader('Content-Type', file.type)

      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) setProgress(Math.round((e.loaded / e.total) * 100))
      }

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) resolve(true)
        // 413 is the project's file size limit in Supabase Storage settings.
        else if (xhr.status === 413) resolve('File is larger than the storage limit for this project.')
        else resolve(`Upload failed with status ${xhr.status}`)
      }
      xhr.onerror = () => resolve('Network error during upload. The upload cannot resume — start again.')
      xhr.send(file)
    })

    // Must be the promise result, not `state`: that closure still holds the value
    // from the render this handler was created in, so a failed upload used to fall
    // through and mark the lesson as having a video it never received.
    if (uploaded !== true) {
      fail(uploaded)
      return
    }

    setState('saving')

    // Step 3 — save the storage path and the duration
    const saveResult = await saveVideoPath(lessonId, path, durationSeconds ?? undefined)
    if (saveResult?.error) {
      fail(saveResult.error.form?.[0] ?? 'Failed to save video path')
      return
    }

    setState('done')
    setProgress(100)
    onUploadComplete()
  }

  return (
    <div className="space-y-2">
      {hasVideo && state === 'idle' && (
        <p className="flex items-center gap-1.5 text-sm text-success">
          <CircleCheck size={14} aria-hidden />
          Video uploaded. Choose a new file to replace it.
        </p>
      )}

      <div className="flex items-center gap-3">
        <input
          ref={fileRef}
          type="file"
          accept=".mp4,.m4v,.webm,.mov,video/mp4,video/webm,video/quicktime"
          className="min-w-0 rounded-lg border border-input bg-surface px-2 py-1.5 text-sm text-fg-muted file:mr-3 file:h-7 file:rounded-md file:border-0 file:bg-surface-2 file:px-2.5 file:text-sm file:font-medium file:text-fg"
          onChange={() => {
            setState('idle')
            setErrorMsg('')
          }}
        />
        <Button
          type="button"
          variant="secondary"
          size="sm"
          isLoading={state === 'signing' || state === 'uploading' || state === 'saving'}
          onClick={handleUpload}
          disabled={state === 'done'}
        >
          {state === 'signing' ? 'Preparing…'
            : state === 'uploading' ? `${progress}%`
            : state === 'saving' ? 'Saving…'
            : state === 'done' ? 'Done'
            : 'Upload'}
        </Button>
      </div>

      {state === 'uploading' && (
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
          <div
            className="h-full rounded-full bg-accent transition-all duration-150"
            style={{ width: `${progress}%` }}
            role="progressbar"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
          />
        </div>
      )}

      {errorMsg && (
        <p className="text-xs text-danger" role="alert">{errorMsg}</p>
      )}

      {state === 'idle' && !hasVideo && (
        <p className="text-xs text-fg-subtle">MP4 (H.264) plays everywhere. Don&apos;t close this tab while uploading.</p>
      )}
    </div>
  )
}
