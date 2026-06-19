'use client'

import { useRef, useState } from 'react'
import { getSignedVideoUploadUrl, saveVideoPath } from '@/actions/lessons'
import { Button } from '@/components/ui/button'

type VideoUploaderProps = {
  lessonId: string
  hasVideo: boolean
  onUploadComplete: () => void
}

type UploadState = 'idle' | 'signing' | 'uploading' | 'saving' | 'done' | 'error'

export function VideoUploader({ lessonId, hasVideo, onUploadComplete }: VideoUploaderProps) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [state, setState] = useState<UploadState>('idle')
  const [progress, setProgress] = useState(0)
  const [errorMsg, setErrorMsg] = useState('')

  const handleUpload = async () => {
    const file = fileRef.current?.files?.[0]
    if (!file) return

    setErrorMsg('')
    setState('signing')

    // Step 1 — get signed upload URL from server
    const result = await getSignedVideoUploadUrl(lessonId)
    if ('error' in result) {
      setErrorMsg(result.error)
      setState('error')
      return
    }

    const { signedUrl, path } = result
    setState('uploading')
    setProgress(0)

    // Step 2 — upload directly to Supabase Storage with XHR for progress tracking
    await new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest()
      xhr.open('PUT', signedUrl)
      xhr.setRequestHeader('Content-Type', file.type)

      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) setProgress(Math.round((e.loaded / e.total) * 100))
      }

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) resolve()
        else reject(new Error(`Upload failed with status ${xhr.status}`))
      }
      xhr.onerror = () => reject(new Error('Network error during upload'))
      xhr.send(file)
    }).catch((err: unknown) => {
      const msg = err instanceof Error ? err.message : 'Upload failed'
      setErrorMsg(msg)
      setState('error')
      return
    })

    if (state === 'error') return

    setState('saving')

    // Step 3 — save the storage path
    const saveResult = await saveVideoPath(lessonId, path)
    if (saveResult?.error) {
      setErrorMsg(saveResult.error.form?.[0] ?? 'Failed to save video path')
      setState('error')
      return
    }

    setState('done')
    setProgress(100)
    onUploadComplete()
  }

  return (
    <div className="space-y-2">
      {hasVideo && state === 'idle' && (
        <p className="text-xs text-emerald-400">✓ Video uploaded — replace below</p>
      )}

      <div className="flex items-center gap-3">
        <input
          ref={fileRef}
          type="file"
          accept="video/*"
          className="rounded-lg border border-stone-700 bg-stone-800/60 px-3 py-1.5 text-xs text-stone-300 file:mr-3 file:rounded-md file:border-0 file:bg-amber-400/10 file:px-2 file:py-1 file:text-xs file:font-medium file:text-amber-400"
          onChange={() => setState('idle')}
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
            : state === 'done' ? '✓ Done'
            : 'Upload'}
        </Button>
      </div>

      {state === 'uploading' && (
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-700">
          <div
            className="h-full rounded-full bg-amber-400 transition-all duration-150"
            style={{ width: `${progress}%` }}
            role="progressbar"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
          />
        </div>
      )}

      {errorMsg && (
        <p className="text-xs text-red-400" role="alert">{errorMsg}</p>
      )}
    </div>
  )
}
