import type { Metadata } from 'next'
import Link from 'next/link'
import { ChevronLeft, Eye } from 'lucide-react'
import { buttonClasses } from '@/components/ui/button-classes'
import { notFound, redirect } from 'next/navigation'
import { getCommunityBySlug, getViewerProfile, getCommunityAdminRole } from '@/lib/community'
import { hasRole } from '@/lib/community-roles'
import { getEditableCourse } from '@/lib/classroom'
import { LessonManager } from '@/components/admin/lesson-manager'
import { Card } from '@/components/ui/card'

export const metadata: Metadata = { title: 'Edit course' }

type PageProps = { params: Promise<{ communitySlug: string; courseSlug: string }> }

export default async function EditCoursePage({ params }: PageProps) {
  const { communitySlug, courseSlug } = await params
  const community = await getCommunityBySlug(communitySlug)
  const viewer = await getViewerProfile()
  if (!community || !viewer) return null

  // Server-side authorization: editing is admin-only, per community.
  const isAdmin = hasRole(await getCommunityAdminRole(community, viewer.id), 'admin')
  if (!isAdmin) redirect(`/${communitySlug}/classroom`)

  const course = await getEditableCourse(courseSlug, community.id)
  if (!course) notFound()

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <Link
            href={`/${communitySlug}/classroom`}
            className="-ml-1 inline-flex h-8 items-center gap-1 rounded-md pr-2 text-sm text-fg-muted transition-colors hover:text-fg"
          >
            <ChevronLeft size={18} aria-hidden />
            Classroom
          </Link>
          <h1 className="mt-1 truncate text-title-lg text-fg">{course.title}</h1>
          <p className="text-sm text-fg-muted">
            {course.status === 'published' ? 'Published' : 'Draft'} ·{' '}
            <span className="tabular-nums">{course.modules.length}</span> module{course.modules.length === 1 ? '' : 's'}
          </p>
        </div>
        <Link
          href={`/${communitySlug}/classroom/${course.slug}`}
          className={buttonClasses({ variant: 'secondary', size: 'sm' })}
        >
          <Eye size={16} aria-hidden />
          Preview
        </Link>
      </div>

      <Card className="p-5">
        <LessonManager
          courseId={course.id}
          courseStatus={course.status}
          initialModules={course.modules.map((m) => ({
            id: m.id,
            title: m.title,
            sort_order: m.sort_order,
            lessons: m.lessons.map((l) => ({
              id: l.id,
              title: l.title,
              is_preview: l.is_preview,
              sort_order: l.sort_order,
              video_storage_path: l.video_storage_path,
            })),
          }))}
        />
      </Card>
    </div>
  )
}
