'use client'

import { useOptimistic, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Plus } from 'lucide-react'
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
export function ClassroomAdminGrid({
  courses,
  canSetPrices,
}: {
  courses: ClassroomCourseCard[]
  /** Only the owner sets course prices. */
  canSetPrices: boolean
}) {
  // Drag reorders show instantly and settle when the refreshed props arrive.
  const [courseList, setOptimisticList] = useOptimistic(courses)
  const [, startTransition] = useTransition()
  const [draggedId, setDraggedId] = useState<string | null>(null)
  const [editing, setEditing] = useState<CourseFormValues | null>(null)
  const [creating, setCreating] = useState(false)
  const router = useRouter()
  const slug = useCommunitySlug()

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

  function handleDrop(e: React.DragEvent, targetId: string) {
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

    startTransition(async () => {
      setOptimisticList(reordered)
      const res = await reorderCommunityCourses(reordered.map((c) => c.id))
      if (!res.success) {
        alert(res.error || 'Failed to reorder courses')
        return
      }
      router.refresh()
    })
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
      <div className="grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
        {courseList.map((course, index) => (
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
            onMoveLeft={index > 0 ? () => handleMoveLeft(course.id) : undefined}
            onMoveRight={index < courseList.length - 1 ? () => handleMoveRight(course.id) : undefined}
            onDuplicate={() => handleDuplicate(course.id)}
            onDelete={() => handleDelete(course)}
          />
        ))}

        {/* "+ New course" outline card matching Screenshot 4 */}
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="flex min-h-36 flex-col items-center justify-center gap-2 rounded-card border border-dashed sm:min-h-64 border-border-strong text-fg-muted transition-colors hover:border-fg-subtle hover:text-fg"
        >
          <Plus size={24} aria-hidden />
          <span className="text-sm font-semibold">New course</span>
        </button>
      </div>

      {(creating || editing) && (
        <CourseFormModal initial={editing ?? undefined} onClose={close} canSetPrices={canSetPrices} />
      )}
    </div>
  )
}
