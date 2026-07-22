import type { Metadata } from 'next'
import { getCommunity, getViewerProfile } from '@/lib/community'
import { getClassroomCourses } from '@/lib/classroom'
import { CourseCard } from '@/components/classroom/course-card'
import { Card } from '@/components/ui/card'

export const metadata: Metadata = { title: 'Classroom — Flag Skool' }

export default async function ClassroomPage() {
  const community = await getCommunity()
  const viewer = await getViewerProfile()
  if (!community || !viewer) return null

  const courses = await getClassroomCourses(community.id, viewer.id, viewer.level)

  if (courses.length === 0) {
    return (
      <Card className="p-12 text-center">
        <p className="text-lg font-semibold text-fg">No courses yet</p>
        <p className="mt-2 text-sm text-fg-subtle">Courses will appear here once published.</p>
      </Card>
    )
  }

  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {courses.map((course) => (
        <CourseCard key={course.id} course={course} />
      ))}
    </div>
  )
}
