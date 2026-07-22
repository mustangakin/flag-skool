import Link from 'next/link'
import Image from 'next/image'
import type { ClassroomCourseCard } from '@/lib/classroom'

function CardInner({ course }: { course: ClassroomCourseCard }) {
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-card border border-border bg-surface">
      <div className="relative aspect-video w-full overflow-hidden bg-surface-2">
        {course.thumbnailUrl ? (
          <Image src={course.thumbnailUrl} alt={course.title} fill className="object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center bg-gradient-to-br from-accent/20 to-surface-2">
            <span className="text-3xl">🎓</span>
          </div>
        )}
        {course.locked && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/60 text-center">
            <span className="text-2xl">🔒</span>
            <span className="text-sm font-semibold text-white">Unlock at Level {course.unlockLevel}</span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h3 className="font-semibold leading-snug text-fg">{course.title}</h3>
        <p className="mt-1 line-clamp-2 text-sm text-fg-muted">{course.description}</p>

        {!course.locked && (
          <div className="mt-auto pt-4">
            <div className="h-1.5 rounded-full bg-surface-2">
              <div
                className="h-1.5 rounded-full bg-accent transition-all"
                style={{ width: `${course.progressPct}%` }}
              />
            </div>
            <p className="mt-1.5 text-xs text-fg-subtle">{course.progressPct}% complete</p>
          </div>
        )}
      </div>
    </div>
  )
}

/** Classroom grid card. Locked courses are not clickable. */
export function CourseCard({ course }: { course: ClassroomCourseCard }) {
  if (course.locked) {
    return (
      <div aria-disabled className="cursor-not-allowed opacity-90">
        <CardInner course={course} />
      </div>
    )
  }
  return (
    <Link href={`/classroom/${course.slug}`} className="group block transition-transform hover:-translate-y-0.5">
      <CardInner course={course} />
    </Link>
  )
}
