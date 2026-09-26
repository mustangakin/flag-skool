'use client'

import { useState } from 'react'
import { parseVideoUrl } from '@/lib/about-media'
import { EmbeddedVideo } from '@/components/video/embedded-video'
import { markdownToHtml } from '@/lib/markdown'
import { saveProgress } from '@/actions/progress'

interface PageViewerProps {
  lessonId: string
  title: string
  contentHtml?: string | null
  videoUrl?: string | null
  signedVideoUrl?: string | null
  transcript?: string | null
  resources?: Array<{ id?: string; title: string; file_storage_path: string; file_type: string }>
  durationSeconds?: number | null
  canEdit?: boolean
  initialCompleted?: boolean
  onStartEditing?: () => void
  onToggleCompleted?: (completed: boolean) => void
}

export function PageViewer({
  lessonId,
  title,
  contentHtml,
  videoUrl,
  signedVideoUrl,
  transcript,
  resources = [],
  durationSeconds,
  canEdit = false,
  initialCompleted = false,
  onStartEditing,
  onToggleCompleted,
}: PageViewerProps) {
  const [completed, setCompleted] = useState(initialCompleted)
  const [toggling, setToggling] = useState(false)

  async function handleToggleComplete() {
    if (toggling) return
    const next = !completed
    setCompleted(next)
    onToggleCompleted?.(next)
    setToggling(true)

    try {
      await saveProgress(lessonId, 0, next)
    } catch (err) {
      console.error('[toggleComplete]', err)
      // Rollback on unexpected failure
      setCompleted(!next)
      onToggleCompleted?.(!next)
    } finally {
      setToggling(false)
    }
  }

  // Check if videoUrl is an embeddable YouTube, Loom, Vimeo, or Wistia video
  const parsedVideo = videoUrl ? parseVideoUrl(videoUrl) : null
  const html = contentHtml ? markdownToHtml(contentHtml) : ''

  return (
    <article className="overflow-hidden rounded-card border border-border bg-surface p-6 shadow-card">
      {/* Page Header */}
      <header className="mb-6 flex items-center justify-between gap-4 border-b border-border pb-4">
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-fg">{title}</h1>

        <div className="flex items-center gap-2">
          {/* Mark Complete Checkmark Button */}
          <button
            type="button"
            onClick={handleToggleComplete}
            title={completed ? 'Mark as incomplete' : 'Mark as completed'}
            className={`grid size-8 place-items-center rounded-full border transition-all ${
              completed
                ? 'border-success bg-success text-white shadow-xs'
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
              className="size-4.5"
            >
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </button>

          {/* Admin Edit Pencil Icon Button */}
          {canEdit && onStartEditing && (
            <button
              type="button"
              onClick={onStartEditing}
              title="Edit page"
              className="grid size-8 place-items-center rounded-full border border-border-strong text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="size-4"
              >
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
              </svg>
            </button>
          )}
        </div>
      </header>

      {/* Video Embed / Player Section */}
      {parsedVideo ? (
        <div className="relative mb-6 aspect-video w-full overflow-hidden rounded-xl border border-border bg-black shadow-md">
          <EmbeddedVideo video={parsedVideo} title={title} sizes="(min-width: 1024px) 65vw, 100vw" priority />
        </div>
      ) : signedVideoUrl ? (
        <div className="relative mb-6 aspect-video w-full overflow-hidden rounded-xl border border-border bg-black shadow-md">
          <video
            src={signedVideoUrl}
            controls
            playsInline
            className="h-full w-full object-contain"
          />
        </div>
      ) : null}

      {/* Rich Text Body */}
      {html ? (
        <div
          dangerouslySetInnerHTML={{ __html: html }}
          className="prose prose-sm max-w-none text-fg-muted [&_p]:leading-relaxed [&_a]:text-link [&_a]:underline"
        />
      ) : !parsedVideo && !signedVideoUrl ? (
        <div className="py-12 text-center text-sm text-fg-subtle">
          This page has no content yet.
        </div>
      ) : null}

      {/* Resources Section matching Screenshot 4 */}
      {resources && resources.length > 0 && (
        <div className="mt-8 border-t border-border pt-6">
          <h3 className="text-sm font-bold text-fg">Resources</h3>
          <div className="mt-3 space-y-2">
            {resources.map((res, i) => (
              <a
                key={res.id || i}
                href={res.file_storage_path}
                target="_blank"
                rel="noopener noreferrer"
                download={res.file_type === 'file'}
                className="flex items-center gap-2.5 rounded-lg border border-border bg-surface-2/60 px-3 py-2 text-xs font-medium text-fg-muted transition-colors hover:border-accent hover:text-fg"
              >
                {res.file_type === 'file' ? (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="size-4 shrink-0 text-fg-subtle">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="size-4 shrink-0 text-fg-subtle">
                    <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                    <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                  </svg>
                )}
                <span className="truncate">{res.title}</span>
              </a>
            ))}
          </div>
        </div>
      )}

      {/* Transcript Section matching Screenshot 4 */}
      {transcript && transcript.trim() && (
        <div className="mt-8 border-t border-border pt-6">
          <h3 className="text-sm font-bold text-fg">Transcript</h3>
          <div className="mt-3 rounded-lg border border-border bg-surface-2/40 p-4 text-xs leading-relaxed text-fg-muted whitespace-pre-wrap">
            {transcript}
          </div>
        </div>
      )}
    </article>
  )
}
