import { redirect } from 'next/navigation'

/**
 * The standalone course catalog is superseded by the membership model — courses
 * now live in the community Classroom. Old links land on Discover.
 */
export default function CoursesPage() {
  redirect('/discover')
}
