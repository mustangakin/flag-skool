import Link from 'next/link'
import { formatDuration } from '@/lib/utils'
import type { ModuleWithLessons } from '@/types/database'

type LessonSidebarProps = {
  modules: ModuleWithLessons[]
  currentLessonId: string
  communitySlug: string
  courseSlug: string
  courseTitle: string
  completedLessonIds: string[]
  progressPct: number
}

/** Classroom lesson rail: numbered lessons grouped by module, with completion ticks. */
export function LessonSidebar({
  modules,
  currentLessonId,
  communitySlug,
  courseSlug,
  courseTitle,
  completedLessonIds,
  progressPct,
}: LessonSidebarProps) {
  const completedSet = new Set(completedLessonIds)

  // Pre-compute 1-based lesson numbers across the whole course (no mutation in render).
  const lessonNumbers = new Map<string, number>()
  modules
    .flatMap((m) => m.lessons)
    .forEach((lesson, index) => lessonNumbers.set(lesson.id, index + 1))

  return (
    <aside className="flex flex-col overflow-y-auto border-r border-border bg-surface">
      <div className="border-b border-border px-4 py-4">
        <p className="text-sm font-semibold text-fg">{courseTitle}</p>
        <div className="mt-2 flex items-center gap-2">
          <div className="h-1.5 flex-1 rounded-full bg-surface-2">
            <div className="h-1.5 rounded-full bg-accent transition-all" style={{ width: `${progressPct}%` }} />
          </div>
          <span className="text-xs text-fg-subtle">{progressPct}%</span>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto py-2">
        {modules.map((module) => (
          <div key={module.id}>
            {modules.length > 1 && (
              <p className="px-4 py-2 text-xs font-semibold uppercase tracking-wider text-fg-subtle">
                {module.title}
              </p>
            )}
            {module.lessons.map((lesson) => {
              const isActive = lesson.id === currentLessonId
              const isCompleted = completedSet.has(lesson.id)
              return (
                <Link key={lesson.id} href={`/${communitySlug}/classroom/${courseSlug}/${lesson.id}`}>
                  <div
                    className={`flex items-start gap-3 px-4 py-3 text-sm transition-colors ${
                      isActive
                        ? 'border-l-2 border-accent bg-accent/10 text-fg'
                        : 'text-fg-muted hover:bg-surface-2 hover:text-fg'
                    }`}
                  >
                    <span className="mt-0.5 w-5 shrink-0 text-center text-xs">
                      {isCompleted ? <span className="text-accent">✓</span> : lessonNumbers.get(lesson.id)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="leading-snug">{lesson.title}</p>
                      {lesson.duration_seconds !== null && (
                        <span className="text-xs text-fg-subtle">
                          {formatDuration(lesson.duration_seconds)}
                        </span>
                      )}
                    </div>
                  </div>
                </Link>
              )
            })}
          </div>
        ))}
      </nav>
    </aside>
  )
}
