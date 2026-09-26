'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import type { ClassroomCourseCard } from '@/lib/classroom'
import { useCommunitySlug } from '@/hooks/use-community-slug'
import { CourseCard } from './course-card'
import { CourseFormModal, type CourseFormValues } from './course-form-modal'
import type { AccessType } from '@/lib/validations/admin-course'
import {
  deleteCommunityCourse,
  duplicateCommunityCourse,
  reorderCommunityCourse,
  reorderCommunityCourses,
} from '@/actions/admin/courses'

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

/** Classroom grid for admins with drag-and-drop reordering matching Skool. */
export function ClassroomAdminGrid({ courses }: { courses: ClassroomCourseCard[] }) {
  const [courseList, setCourseList] = useState(courses)
  const [draggedId, setDraggedId] = useState<string | null>(null)
  const [editing, setEditing] = useState<CourseFormValues | null>(null)
  const [creating, setCreating] = useState(false)
  const router = useRouter()
  const slug = useCommunitySlug()

  useEffect(() => {
    setCourseList(courses)
  }, [courses])

  function close() {
    setEditing(null)
    setCreating(false)
    router.refresh()
  }

  function handleDragStart(e: React.DragEvent, id: string) {
    e.dataTransfer.setData('text/plain', id)
    e.dataTransfer.effectAllowed = 'move'
    setDraggedId(id)
  }

  function handleDragOver(e: React.DragEvent) {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
  }

  async function handleDrop(e: React.DragEvent, targetId: string) {
    e.preventDefault()
    const sourceId = e.dataTransfer.getData('text/plain') || draggedId
    setDraggedId(null)

    if (!sourceId || sourceId === targetId) return

    const sourceIndex = courseList.findIndex((c) => c.id === sourceId)
    const targetIndex = courseList.findIndex((c) => c.id === targetId)
    if (sourceIndex === -1 || targetIndex === -1) return

    const reordered = [...courseList]
    const [moved] = reordered.splice(sourceIndex, 1)
    reordered.splice(targetIndex, 0, moved)

    // Optimistic UI update
    setCourseList(reordered)

    const res = await reorderCommunityCourses(reordered.map((c) => c.id))
    if (!res.success) {
      alert(res.error || 'Failed to reorder courses')
      setCourseList(courses)
    } else {
      router.refresh()
    }
  }

  function handleDragEnd() {
    setDraggedId(null)
  }

  async function handleMoveLeft(courseId: string) {
    await reorderCommunityCourse(courseId, 'left')
    router.refresh()
  }

  async function handleMoveRight(courseId: string) {
    await reorderCommunityCourse(courseId, 'right')
    router.refresh()
  }

  async function handleDuplicate(courseId: string) {
    await duplicateCommunityCourse(courseId)
    router.refresh()
  }

  async function handleDelete(course: ClassroomCourseCard) {
    if (!confirm(`Are you sure you want to delete "${course.title}"?`)) return
    const res = await deleteCommunityCourse(course.id)
    if (!res.success) {
      alert(res.error)
      return
    }
    router.refresh()
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {courseList.map((course) => (
          <CourseCard
            key={course.id}
            course={course}
            communitySlug={slug}
            isAdmin={true}
            draggable={true}
            isDragging={draggedId === course.id}
            onDragStart={(e) => handleDragStart(e, course.id)}
            onDragOver={handleDragOver}
            onDrop={(e) => handleDrop(e, course.id)}
            onDragEnd={handleDragEnd}
            onEdit={() => setEditing(toFormValues(course))}
            onMoveLeft={() => handleMoveLeft(course.id)}
            onMoveRight={() => handleMoveRight(course.id)}
            onDuplicate={() => handleDuplicate(course.id)}
            onDelete={() => handleDelete(course)}
          />
        ))}

        {/* "+ New course" outline card matching Screenshot 4 */}
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="group flex min-h-[16rem] flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed border-border-strong bg-surface/40 text-fg-muted transition-colors hover:border-accent hover:bg-surface-2 hover:text-fg"
        >
          <span className="text-sm font-semibold">+ New course</span>
        </button>
      </div>

      {/* Pagination Footer (Matching Screenshot 4) */}
      <div className="flex items-center justify-between text-xs text-fg-muted pt-4 border-t border-border">
        <div className="flex items-center gap-2">
          <span className="cursor-not-allowed opacity-50">&lt; Previous</span>
          <span className="grid size-6 place-items-center rounded-full bg-[#FDE047] font-bold text-neutral-950">
            1
          </span>
          <span className="cursor-not-allowed opacity-50">Next &gt;</span>
        </div>
        <span>
          1-{courseList.length} of {courseList.length}
        </span>
      </div>

      {(creating || editing) && (
        <CourseFormModal initial={editing ?? undefined} onClose={close} />
      )}
    </div>
  )
}
