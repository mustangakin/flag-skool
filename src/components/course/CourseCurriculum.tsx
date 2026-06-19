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
        <h2 id="curriculum-heading" className="text-xl font-semibold text-white">
          Curriculum
        </h2>
        <span className="text-sm text-stone-500">
          {totalLessons} lesson{totalLessons !== 1 ? 's' : ''}
          {totalSeconds > 0 && ` · ${formatDuration(totalSeconds)}`}
        </span>
      </div>

      <div className="space-y-3">
        {modules.map((mod) => (
          <div key={mod.id} className="rounded-xl border border-stone-800 bg-stone-900 overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-stone-800">
              <h3 className="text-sm font-semibold text-white">{mod.title}</h3>
              <span className="text-xs text-stone-500">
                {mod.lessons.length} lesson{mod.lessons.length !== 1 ? 's' : ''}
              </span>
            </div>

            <ul className="divide-y divide-stone-800/60">
              {mod.lessons.map((lesson) => {
                const accessible = isEnrolled || lesson.is_preview
                return (
                  <li
                    key={lesson.id}
                    className="flex items-center gap-3 px-4 py-3"
                  >
                    <span className="shrink-0 text-stone-500" aria-hidden>
                      {accessible ? '▶' : '🔒'}
                    </span>

                    <span className={`flex-1 text-sm ${accessible ? 'text-stone-200' : 'text-stone-500'}`}>
                      {lesson.title}
                    </span>

                    <div className="flex shrink-0 items-center gap-2">
                      {lesson.is_preview && (
                        <span className="rounded-full bg-amber-400/10 px-2 py-0.5 text-xs font-medium text-amber-400">
                          Preview
                        </span>
                      )}
                      {lesson.duration_seconds != null && lesson.duration_seconds > 0 && (
                        <span className="text-xs text-stone-500">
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
