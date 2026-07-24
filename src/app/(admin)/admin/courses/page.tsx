import { redirect } from 'next/navigation'

/** Retired: courses are managed inline on the community Classroom. */
export default function AdminCoursesPage() {
  redirect('/flag-skool/classroom')
}
