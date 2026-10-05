import type { Metadata } from 'next'
import { getCommunityBySlug, getViewerProfile, getCommunityAdminRole } from '@/lib/community'
import { can, hasRole } from '@/lib/community-roles'
import { getClassroomCourses } from '@/lib/classroom'
import { CourseCard } from '@/components/classroom/course-card'
import { ClassroomAdminGrid } from '@/components/classroom/classroom-admin-grid'
import { GraduationCap } from 'lucide-react'
import { PageHeader } from '@/components/ui/page-header'
import { EmptyState } from '@/components/ui/empty-state'

export const metadata: Metadata = { title: 'Classroom' }

export default async function ClassroomPage({
  params,
}: {
  params: Promise<{ communitySlug: string }>
}) {
  const { communitySlug } = await params
  const community = await getCommunityBySlug(communitySlug)
  const viewer = await getViewerProfile()
  if (!community || !viewer) return null

  const role = await getCommunityAdminRole(community, viewer.id)
  const isAdmin = hasRole(role, 'admin')
  const courses = await getClassroomCourses(community.id, viewer.id, viewer.level, { isAdmin })

  const started = courses.filter((c) => c.progressPct > 0 && c.progressPct < 100).length
  const description =
    courses.length === 0
      ? undefined
      : `${courses.length} ${courses.length === 1 ? 'course' : 'courses'}${started ? ` · ${started} in progress` : ''}`

  return (
    <div className="space-y-6">
      <PageHeader title="Classroom" description={description} />
      {isAdmin ? (
        // Admins always get the grid so the "New course" card is reachable, even at zero.
        <ClassroomAdminGrid courses={courses} canSetPrices={can(role, 'manageMoney')} />
      ) : courses.length === 0 ? (
        <div className="rounded-card border border-dashed border-border-strong">
          <EmptyState
            icon={GraduationCap}
            title="No courses yet"
            description="When the community publishes a course, it shows up here with your progress."
          />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
          {courses.map((course) => (
            <CourseCard key={course.id} course={course} communitySlug={community.slug} />
          ))}
        </div>
      )}
    </div>
  )
}
