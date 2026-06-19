import Link from 'next/link'
import { formatDuration } from '@/lib/utils'
import type { ModuleWithLessons } from '@/types/database'

type LessonSidebarProps = {
  modules: ModuleWithLessons[]
  currentLessonId: string
  isEnrolled: boolean
  courseSlug: string
  completedLessonIds: string[]
}

export function LessonSidebar({
  modules,
  currentLessonId,
  isEnrolled,
  courseSlug,
  completedLessonIds,
}: LessonSidebarProps) {
  const completedSet = new Set(completedLessonIds)

  return (
    <aside className="flex flex-col overflow-y-auto border-r border-stone-800 bg-stone-900">
      <div className="border-b border-stone-800 px-4 py-3">
        <p className="text-xs font-semibold uppercase tracking-widest text-stone-500">Course Content</p>
      </div>

      <nav className="flex-1 overflow-y-auto py-2">
        {modules.map((module) => (
          <div key={module.id}>
            <p className="px-4 py-2 text-xs font-semibold uppercase tracking-wider text-stone-500">
              {module.title}
            </p>

            {module.lessons.map((lesson) => {
              const isActive = lesson.id === currentLessonId
              const isCompleted = completedSet.has(lesson.id)
              const isAccessible = isEnrolled || lesson.is_preview

              const content = (
                <div
                  className={[
                    'flex items-start gap-3 px-4 py-3 text-sm transition-colors',
                    isActive
                      ? 'border-l-2 border-amber-400 bg-amber-400/10 text-white'
                      : isAccessible
                        ? 'text-stone-300 hover:bg-stone-800 hover:text-white'
                        : 'cursor-not-allowed text-stone-600',
                  ].join(' ')}
                >
                  <span className="mt-0.5 shrink-0 text-base leading-none">
                    {isCompleted ? (
                      <span className="text-amber-400">✓</span>
                    ) : isAccessible ? (
                      <span className="text-stone-500">▶</span>
                    ) : (
                      <span className="text-stone-700">🔒</span>
                    )}
                  </span>

                  <div className="min-w-0 flex-1">
                    <p className="leading-snug">{lesson.title}</p>
                    <div className="mt-0.5 flex items-center gap-2">
                      {lesson.duration_seconds !== null && (
                        <span className="text-xs text-stone-500">
                          {formatDuration(lesson.duration_seconds)}
                        </span>
                      )}
                      {lesson.is_preview && !isEnrolled && (
                        <span className="rounded-full bg-amber-400/20 px-1.5 py-0.5 text-xs font-medium text-amber-400">
                          Preview
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )

              return isAccessible ? (
                <Link key={lesson.id} href={`/learn/${courseSlug}/${lesson.id}`}>
                  {content}
                </Link>
              ) : (
                <div key={lesson.id}>{content}</div>
              )
            })}
          </div>
        ))}
      </nav>
    </aside>
  )
}
