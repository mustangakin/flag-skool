'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { ClassroomCourseCard } from '@/lib/classroom'
import { useCommunitySlug } from '@/hooks/use-community-slug'
import { CourseCard } from './course-card'
import { CourseFormModal, type CourseFormValues } from './course-form-modal'
import type { AccessType } from '@/lib/validations/admin-course'

function toFormValues(course: ClassroomCourseCard): CourseFormValues {
  return {
    id: course.id,
    title: course.title,
    description: course.description,
    accessType: course.accessType as AccessType,
    unlockLevel: course.unlockLevel,
    priceNgn: Math.round(course.priceNgn / 100), // kobo → NGN
    unlockAfterDays: course.unlockAfterDays ?? 7,
    coverUrl: course.thumbnailUrl,
    published: course.status === 'published',
  }
}

/** Classroom grid for admins: every course (drafts included) plus inline add/edit. */
export function ClassroomAdminGrid({ courses }: { courses: ClassroomCourseCard[] }) {
  const [editing, setEditing] = useState<CourseFormValues | null>(null)
  const [creating, setCreating] = useState(false)
  const router = useRouter()
  const slug = useCommunitySlug()

  function close() {
    setEditing(null)
    setCreating(false)
    router.refresh()
  }

  return (
    <>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {courses.map((course) => (
          <div key={course.id} className="relative">
            <CourseCard course={course} communitySlug={slug} />
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                onClick={() => setEditing(toFormValues(course))}
                className="flex-1 rounded-lg border border-border-strong py-1.5 text-xs font-semibold text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
              >
                Edit
              </button>
              <Link
                href={`/${slug}/classroom/${course.slug}/edit`}
                className="flex-1 rounded-lg border border-border-strong py-1.5 text-center text-xs font-semibold text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
              >
                Lessons
              </Link>
            </div>
          </div>
        ))}

        <button
          type="button"
          onClick={() => setCreating(true)}
          className="group flex min-h-[15rem] flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed border-border-strong bg-surface/50 text-fg-muted transition-colors hover:border-link hover:bg-surface-2 hover:text-fg"
        >
          <span className="grid size-11 place-items-center rounded-full border border-border-strong text-2xl transition-colors group-hover:border-link">
            +
          </span>
          <span className="text-sm font-semibold">New course</span>
        </button>
      </div>

      {(creating || editing) && (
        <CourseFormModal initial={editing ?? undefined} onClose={close} />
      )}
    </>
  )
}
