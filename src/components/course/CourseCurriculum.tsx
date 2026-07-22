import { formatDuration } from '@/lib/utils'
import type { ModuleWithLessons } from '@/types/database'

type CourseCurriculumProps = {
  modules: ModuleWithLessons[]
  isEnrolled: boolean
}

export function CourseCurriculum({ modules, isEnrolled }: CourseCurriculumProps) {
  const totalLessons = modules.reduce((sum, m) => sum + m.lessons.length, 0)
  const totalSeconds = modules.reduce(
    (sum, m) => sum + m.lessons.reduce((s, l) => s + (l.duration_seconds ?? 0), 0),
    0,
  )

  return (
    <section aria-labelledby="curriculum-heading">
      <div className="mb-4 flex items-baseline gap-3">
        <h2 id="curriculum-heading" className="text-xl font-semibold text-fg">
          Curriculum
        </h2>
        <span className="text-sm text-fg-subtle">
          {totalLessons} lesson{totalLessons !== 1 ? 's' : ''}
          {totalSeconds > 0 && ` · ${formatDuration(totalSeconds)}`}
        </span>
      </div>

      <div className="space-y-3">
        {modules.map((mod) => (
          <div key={mod.id} className="rounded-xl border border-border bg-surface overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-border">
              <h3 className="text-sm font-semibold text-fg">{mod.title}</h3>
              <span className="text-xs text-fg-subtle">
                {mod.lessons.length} lesson{mod.lessons.length !== 1 ? 's' : ''}
              </span>
            </div>

            <ul className="divide-y divide-border/60">
              {mod.lessons.map((lesson) => {
                const accessible = isEnrolled || lesson.is_preview
                return (
                  <li
                    key={lesson.id}
                    className="flex items-center gap-3 px-4 py-3"
                  >
                    <span className="shrink-0 text-fg-subtle" aria-hidden>
                      {accessible ? '▶' : '🔒'}
                    </span>

                    <span className={`flex-1 text-sm ${accessible ? 'text-fg' : 'text-fg-subtle'}`}>
                      {lesson.title}
                    </span>

                    <div className="flex shrink-0 items-center gap-2">
                      {lesson.is_preview && (
                        <span className="rounded-full bg-accent/10 px-2 py-0.5 text-xs font-medium text-accent">
                          Preview
                        </span>
                      )}
                      {lesson.duration_seconds != null && lesson.duration_seconds > 0 && (
                        <span className="text-xs text-fg-subtle">
                          {formatDuration(lesson.duration_seconds)}
                        </span>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}
