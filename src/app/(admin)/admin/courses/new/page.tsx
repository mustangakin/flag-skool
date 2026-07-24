import { redirect } from 'next/navigation'

/** Retired: use the "New course" card on the community Classroom. */
export default function AdminNewCoursePage() {
  redirect('/flag-skool/classroom')
}
