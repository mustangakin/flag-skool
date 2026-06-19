import Link from 'next/link'
import { formatNaira } from '@/lib/utils'
import type { Course } from '@/types/database'

type CourseCardProps = {
  course: Course & { _count: { enrollments: number } }
}

export function CourseCard({ course }: CourseCardProps) {
  return (
    <Link
      href={`/courses/${course.slug}`}
      className="group block rounded-2xl border border-stone-800 bg-stone-900 overflow-hidden hover:border-stone-700 transition-colors"
    >
      <div className="relative aspect-video w-full overflow-hidden bg-stone-800">
        {course.thumbnail_url ? (
          <img
            src={course.thumbnail_url}
            alt={course.title}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="h-full w-full bg-[radial-gradient(ellipse_at_top_left,_oklch(35%_0.12_60/0.3),_oklch(15%_0.05_60/0.2))]" />
        )}
        {course.category && (
          <span className="absolute left-3 top-3 rounded-full bg-stone-950/80 px-2.5 py-1 text-xs font-medium text-stone-300 backdrop-blur-sm">
            {course.category}
          </span>
        )}
      </div>

      <div className="p-5">
        <h3 className="font-semibold text-white leading-snug group-hover:text-amber-400 transition-colors line-clamp-2">
          {course.title}
        </h3>
        <p className="mt-2 text-sm text-stone-400 line-clamp-2">{course.description}</p>

        <div className="mt-4 flex items-center justify-between">
          <span className="text-lg font-bold text-amber-400">{formatNaira(course.price_ngn)}</span>
          <span className="text-xs text-stone-500">
            {course._count.enrollments} student{course._count.enrollments !== 1 ? 's' : ''}
          </span>
        </div>
      </div>
    </Link>
  )
}
