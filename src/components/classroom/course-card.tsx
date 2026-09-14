import Link from 'next/link'
import Image from 'next/image'
import type { ClassroomCourseCard } from '@/lib/classroom'

function CardInner({ course }: { course: ClassroomCourseCard }) {
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-card border border-border bg-surface shadow-card transition-shadow duration-150 group-hover:shadow-pop">
      <div className="relative aspect-video w-full overflow-hidden bg-surface-2">
        {course.thumbnailUrl ? (
          <Image src={course.thumbnailUrl} alt={course.title} fill className="object-cover" sizes="(min-width:1024px) 30vw, (min-width:640px) 45vw, 90vw" />
        ) : (
          <div className="flex h-full items-center justify-center bg-gradient-to-br from-accent/25 to-surface-2">
            <span className="text-3xl">🎓</span>
          </div>
        )}
        {course.locked && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-black/65 text-center backdrop-blur-[1px]">
            <span className="text-2xl">🔒</span>
            <span className="text-sm font-semibold text-white">
              {course.lockReason ?? `Unlock at Level ${course.unlockLevel}`}
            </span>
          </div>
        )}
        {course.status === 'draft' && (
          <span className="absolute left-2 top-2 rounded-pill bg-fg px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-wide text-bg">
            Draft
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h3 className="font-bold leading-snug text-fg">{course.title}</h3>
        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-fg-muted">{course.description}</p>

        {!course.locked && (
          <div className="mt-auto flex items-center gap-2 pt-4">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2">
              <div
                className="h-full rounded-full bg-accent transition-all"
                style={{ width: `${course.progressPct}%` }}
              />
            </div>
            <span className="shrink-0 text-xs font-semibold text-fg-muted">{course.progressPct}%</span>
          </div>
        )}
      </div>
    </div>
  )
}

/** Classroom grid card. Locked courses are not clickable. */
export function CourseCard({
  course,
  communitySlug,
}: {
  course: ClassroomCourseCard
  communitySlug: string
}) {
  if (course.locked) {
    return (
      <div aria-disabled className="group cursor-not-allowed opacity-90">
        <CardInner course={course} />
      </div>
    )
  }
  return (
    <Link
      href={`/${communitySlug}/classroom/${course.slug}`}
      target="_blank"
      rel="noopener noreferrer"
      className="group block transition-transform duration-150 hover:-translate-y-0.5"
    >
      <CardInner course={course} />
    </Link>
  )
}
