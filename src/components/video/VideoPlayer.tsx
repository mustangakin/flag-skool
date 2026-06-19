'use client'

import { useEffect, useRef, useCallback } from 'react'
import { saveProgress } from '@/actions/progress'
import { formatDuration } from '@/lib/utils'

type VideoPlayerProps = {
  src: string
  lessonId: string
  initialProgress: number
  duration: number | null
}

const SAVE_INTERVAL_MS = 30_000
const COMPLETION_THRESHOLD = 0.9

export function VideoPlayer({ src, lessonId, initialProgress, duration }: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const completedRef = useRef(false)

  useEffect(() => {
    const video = videoRef.current
    if (!video || initialProgress <= 0) return

    const seek = () => { video.currentTime = initialProgress }
    // Setting currentTime before metadata loads is silently ignored by browsers.
    // Wait for the loadedmetadata event if the element isn't ready yet.
    if (video.readyState >= 1) {
      seek()
    } else {
      video.addEventListener('loadedmetadata', seek, { once: true })
      return () => video.removeEventListener('loadedmetadata', seek)
    }
  }, [initialProgress])

  const flushSave = useCallback(async (currentTime: number, completed: boolean) => {
    await saveProgress(lessonId, Math.floor(currentTime), completed)
  }, [lessonId])

  const scheduleSave = useCallback((currentTime: number, completed: boolean) => {
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    saveTimerRef.current = setTimeout(() => {
      flushSave(currentTime, completed)
    }, SAVE_INTERVAL_MS)
  }, [flushSave])

  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    const handleTimeUpdate = () => {
      const isComplete =
        !completedRef.current &&
        video.duration > 0 &&
        video.currentTime / video.duration >= COMPLETION_THRESHOLD

      if (isComplete) {
        completedRef.current = true
        flushSave(video.currentTime, true)
        return
      }

      scheduleSave(video.currentTime, completedRef.current)
    }

    video.addEventListener('timeupdate', handleTimeUpdate)
    return () => {
      video.removeEventListener('timeupdate', handleTimeUpdate)
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current)
        if (video.currentTime > 0) {
          flushSave(video.currentTime, completedRef.current)
        }
      }
    }
  }, [flushSave, scheduleSave])

  return (
    <div className="overflow-hidden rounded-2xl border border-stone-800 bg-stone-900">
      <video
        ref={videoRef}
        src={src}
        controls
        className="aspect-video w-full"
        playsInline
      />
      {duration !== null && (
        <p className="px-4 py-2 text-xs text-stone-500">
          Duration: {formatDuration(duration)}
        </p>
      )}
    </div>
  )
}
