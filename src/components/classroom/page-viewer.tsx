'use client'

import { useState } from 'react'
import { parseVideoUrl } from '@/lib/about-media'
import { EmbeddedVideo } from '@/components/video/embedded-video'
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

  return (
    <article className="overflow-hidden rounded-card border border-border bg-surface p-6 shadow-card">
      <header className="mb-6 flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-2">
          <h1 className="truncate text-xl font-bold tracking-tight text-fg">{title}</h1>
          {!published && (
            <span className="shrink-0 rounded-pill bg-surface-2 px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-wide text-fg-subtle">
              Draft
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={handleToggleComplete}
            disabled={toggling}
            aria-pressed={completed}
            title={completed ? 'Mark as incomplete' : 'Mark as completed'}
            className={`grid size-8 place-items-center rounded-full border transition-colors disabled:opacity-60 ${
              completed
                ? 'border-success bg-success text-white'
                : 'border-border-strong text-fg-subtle hover:border-fg-muted hover:text-fg'
            }`}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="size-4"
              aria-hidden
            >
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </button>

          {canEdit && onStartEditing && (
            <button
              type="button"
              onClick={onStartEditing}
              title="Edit page"
              aria-label="Edit page"
              className="grid size-8 place-items-center rounded-full text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="size-4"
                aria-hidden
              >
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
              </svg>
            </button>
          )}
        </div>
      </header>

      {error && <p className="-mt-3 mb-4 text-xs font-medium text-danger">{error}</p>}

      {parsedVideo ? (
        <div className="relative mb-6 aspect-video w-full overflow-hidden rounded-xl bg-black">
          <EmbeddedVideo video={parsedVideo} title={title} sizes="(min-width: 1024px) 65vw, 100vw" priority />
        </div>
      ) : signedVideoUrl ? (
        <div className="relative mb-6 aspect-video w-full overflow-hidden rounded-xl bg-black">
          <video src={signedVideoUrl} controls playsInline className="h-full w-full object-contain" />
        </div>
      ) : null}

      {html ? (
        <div
          dangerouslySetInnerHTML={{ __html: html }}
          className="lesson-prose"
        />
      ) : !hasVideo ? (
        <p className="py-12 text-center text-sm text-fg-subtle">This page has no content yet.</p>
      ) : null}

      {resources.length > 0 && (
        <section className="mt-8 border-t border-border pt-6">
          <h2 className="text-sm font-bold text-fg">Resources</h2>
          <ul className="mt-3 space-y-2">
            {resources.map((res, i) => {
              const href = resourceHref(res, signedResourceUrls)
              if (!href) return null
              return (
                <li key={res.id ?? i}>
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2.5 rounded-lg border border-border bg-surface-2/60 px-3 py-2 text-xs font-medium text-fg-muted transition-colors hover:border-accent hover:text-fg"
                  >
                    <ResourceIcon type={res.file_type} />
                    <span className="truncate">{res.title}</span>
                  </a>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {transcript?.trim() && (
        <section className="mt-8 border-t border-border pt-6">
          <h2 className="text-sm font-bold text-fg">Transcript</h2>
          <div className="mt-3 max-h-80 overflow-y-auto whitespace-pre-wrap rounded-lg border border-border bg-surface-2/40 p-4 text-xs leading-relaxed text-fg-muted">
            {transcript}
          </div>
        </section>
      )}

      {nextLesson && onGoToLesson && (
        <footer className="mt-8 flex justify-end border-t border-border pt-5">
          <button
            type="button"
            onClick={() => onGoToLesson(nextLesson.id)}
            className="inline-flex max-w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
          >
            <span className="truncate">Next: {nextLesson.title}</span>
            <span aria-hidden>→</span>
          </button>
        </footer>
      )}
    </article>
  )
}

export function ResourceIcon({ type }: { type: string }) {
  return type === 'file' ? (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="size-4 shrink-0 text-fg-subtle" aria-hidden>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="size-4 shrink-0 text-fg-subtle" aria-hidden>
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  )
}
