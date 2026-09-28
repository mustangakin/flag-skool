'use client'

import { useState } from 'react'
import { Check, ChevronLeft, ChevronRight, ExternalLink, FileText, Link2, Pencil } from 'lucide-react'
import { parseVideoUrl } from '@/lib/about-media'
import { EmbeddedVideo } from '@/components/video/embedded-video'
import { buttonClasses } from '@/components/ui/button-classes'
import { toSafeLink } from '@/lib/links'
import { saveProgress } from '@/actions/progress'
import type { LessonResourceItem } from './course-player'

interface PageViewerProps {
  lessonId: string
  title: string
  published: boolean
  contentHtml?: string | null
  videoUrl?: string | null
  signedVideoUrl?: string | null
  transcript?: string | null
  resources?: LessonResourceItem[]
  signedResourceUrls?: Record<string, string>
  canEdit?: boolean
  initialCompleted?: boolean
  prevLesson?: { id: string; title: string } | null
  nextLesson?: { id: string; title: string } | null
  onStartEditing?: () => void
  onToggleCompleted?: (completed: boolean) => void
  onGoToLesson?: (lessonId: string) => void
}

/** Where a resource opens: files use their signed URL (keyed by path), links must be http(s). */
function resourceHref(res: LessonResourceItem, signed: Record<string, string>): string | null {
  if (res.file_type === 'file') return signed[res.file_storage_path] ?? null
  return toSafeLink(res.file_storage_path)
}

export function PageViewer({
  lessonId,
  title,
  published,
  contentHtml,
  videoUrl,
  signedVideoUrl,
  transcript,
  resources = [],
  signedResourceUrls = {},
  canEdit = false,
  initialCompleted = false,
  prevLesson,
  nextLesson,
  onStartEditing,
  onToggleCompleted,
  onGoToLesson,
}: PageViewerProps) {
  const [completed, setCompleted] = useState(initialCompleted)
  const [toggling, setToggling] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleToggleComplete() {
    if (toggling) return
    const next = !completed
    setCompleted(next)
    onToggleCompleted?.(next)
    setToggling(true)
    setError(null)

    const res = await saveProgress(lessonId, 0, next).catch(() => ({ error: 'Could not save progress.' }))
    if ('error' in res) {
      setCompleted(!next)
      onToggleCompleted?.(!next)
      setError(res.error)
    }
    setToggling(false)
  }

  const parsedVideo = videoUrl ? parseVideoUrl(videoUrl) : null
  // Already sanitized on the server (lessonBodyHtml in CoursePlayerPage / saveLessonPage).
  const html = contentHtml ?? ''
  const hasVideo = Boolean(parsedVideo || signedVideoUrl)

  const video = parsedVideo ? (
    <EmbeddedVideo video={parsedVideo} title={title} sizes="(min-width: 1024px) 65vw, 100vw" priority />
  ) : signedVideoUrl ? (
    <video src={signedVideoUrl} controls playsInline preload="metadata" className="h-full w-full object-contain" />
  ) : null

  return (
    <article className="min-w-0">
      {/* The video leads: it is the lesson. No card around it. */}
      {video && (
        <div className="relative -mx-4 mb-6 aspect-video overflow-hidden bg-black sm:mx-0 sm:rounded-2xl">{video}</div>
      )}

      <header className="mb-6 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-title-lg text-fg">{title}</h1>
          {(!published || completed) && (
            <div className="mt-2 flex items-center gap-2">
              {!published && (
                <span className="inline-flex h-6 items-center rounded-md bg-surface-2 px-2 text-caption font-semibold text-fg-muted">
                  Draft
                </span>
              )}
              {completed && (
                <span className="inline-flex h-6 items-center gap-1 rounded-md bg-success/12 px-2 text-caption font-semibold text-success">
                  <Check size={14} aria-hidden />
                  Completed
                </span>
              )}
            </div>
          )}
        </div>

        {canEdit && onStartEditing && (
          <button
            type="button"
            onClick={onStartEditing}
            className={`shrink-0 ${buttonClasses({ variant: 'secondary', size: 'sm' })}`}
          >
            <Pencil size={16} aria-hidden />
            Edit
          </button>
        )}
      </header>

      {html ? (
        <div dangerouslySetInnerHTML={{ __html: html }} className="lesson-prose" />
      ) : !hasVideo ? (
        <p className="py-12 text-center text-sm text-fg-muted">This page doesn&apos;t have any content yet.</p>
      ) : null}

      {resources.length > 0 && (
        <section aria-labelledby={`resources-${lessonId}`} className="mt-10 max-w-[68ch]">
          <h2 id={`resources-${lessonId}`} className="text-title-sm font-semibold text-fg">
            Resources
          </h2>
          <ul className="mt-3 divide-y divide-border overflow-hidden rounded-card border border-border bg-surface">
            {resources.map((res, i) => {
              const href = resourceHref(res, signedResourceUrls)
              if (!href) return null
              return (
                <li key={res.id ?? i}>
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-h-12 items-center gap-3 px-4 text-sm text-fg transition-colors hover:bg-surface-2"
                  >
                    <ResourceIcon type={res.file_type} />
                    <span className="min-w-0 flex-1 truncate">{res.title}</span>
                    <ExternalLink size={16} aria-hidden className="shrink-0 text-fg-subtle" />
                  </a>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {transcript?.trim() && (
        <details className="group mt-10 max-w-[68ch] border-y border-border">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between text-title-sm font-semibold text-fg [&::-webkit-details-marker]:hidden">
            Transcript
            <ChevronRight size={16} aria-hidden className="text-fg-subtle transition-transform duration-180 group-open:rotate-90" />
          </summary>
          <div className="max-h-96 overflow-y-auto whitespace-pre-wrap pb-5 text-sm leading-relaxed text-fg-muted">
            {transcript}
          </div>
        </details>
      )}

      {/* Lesson action bar: sticky at the bottom on phones, inline below the lesson on desktop. */}
      <footer className="pb-safe sticky bottom-0 z-10 -mx-4 mt-10 border-t border-border bg-bg/95 px-4 py-3 backdrop-blur-md md:static md:mx-0 md:bg-transparent md:px-0 md:py-5 md:backdrop-blur-none">
        {error && (
          <p className="mb-2 text-sm text-danger" role="alert">
            {error}
          </p>
        )}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => prevLesson && onGoToLesson?.(prevLesson.id)}
            disabled={!prevLesson}
            aria-label={prevLesson ? `Previous: ${prevLesson.title}` : 'No previous lesson'}
            className={buttonClasses({ variant: 'ghost' })}
          >
            <ChevronLeft size={18} aria-hidden />
            <span className="hidden md:inline">Previous</span>
          </button>

          <button
            type="button"
            onClick={handleToggleComplete}
            disabled={toggling}
            aria-pressed={completed}
            className={`flex-1 md:flex-none ${buttonClasses({ variant: completed ? 'secondary' : 'primary' })}`}
          >
            <Check size={18} aria-hidden />
            {completed ? 'Completed' : 'Mark complete'}
          </button>

          <button
            type="button"
            onClick={() => nextLesson && onGoToLesson?.(nextLesson.id)}
            disabled={!nextLesson}
            aria-label={nextLesson ? `Next: ${nextLesson.title}` : 'No next lesson'}
            className={`md:ml-auto md:max-w-[50%] ${buttonClasses({ variant: 'ghost' })}`}
          >
            <span className="hidden truncate md:inline">{nextLesson ? `Next: ${nextLesson.title}` : 'Next'}</span>
            <ChevronRight size={18} aria-hidden />
          </button>
        </div>
      </footer>
    </article>
  )
}

export function ResourceIcon({ type }: { type: string }) {
  return type === 'file' ? (
    <FileText size={18} aria-hidden className="shrink-0 text-fg-subtle" />
  ) : (
    <Link2 size={18} aria-hidden className="shrink-0 text-fg-subtle" />
  )
}
