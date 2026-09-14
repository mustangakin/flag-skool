import type { Metadata } from 'next'
import { getCommunityBySlug, getViewerProfile, getCommunityAdminRole } from '@/lib/community'
import { getClassroomCourses } from '@/lib/classroom'
import { CourseCard } from '@/components/classroom/course-card'
import { ClassroomAdminGrid } from '@/components/classroom/classroom-admin-grid'
import { Card } from '@/components/ui/card'

export const metadata: Metadata = { title: 'Classroom — Flag Skool' }

export default async function ClassroomPage({
  params,
}: {
  params: Promise<{ communitySlug: string }>
}) {
  const { communitySlug } = await params
  const community = await getCommunityBySlug(communitySlug)
  const viewer = await getViewerProfile()
  if (!community || !viewer) return null

  const isAdmin = (await getCommunityAdminRole(community, viewer.id)) !== null
  const courses = await getClassroomCourses(community.id, viewer.id, viewer.level, { isAdmin })

  // Admins always get the grid so the "New course" card is reachable, even at zero.
  if (isAdmin) {
    return <ClassroomAdminGrid courses={courses} />
  }

  if (courses.length === 0) {
    return (
      <Card className="p-12 text-center">
        <p className="text-lg font-semibold text-fg">No courses yet</p>
        <p className="mt-2 text-sm text-fg-subtle">Courses will appear here once published.</p>
      </Card>
    )
  }

  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {courses.map((course) => (
        <CourseCard key={course.id} course={course} communitySlug={community.slug} />
      ))}
    </div>
  )
}
