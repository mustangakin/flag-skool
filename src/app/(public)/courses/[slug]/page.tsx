import { redirect } from 'next/navigation'

/**
 * Individual course sales pages are superseded by the membership model. Courses
 * move into the community Classroom (built in a later slice); redirect for now.
 */
export default function CourseDetailRedirect() {
  redirect('/flag-skool')
}
