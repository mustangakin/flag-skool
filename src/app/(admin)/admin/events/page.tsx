import { redirect } from 'next/navigation'

/** Retired: events are managed inline on the community Calendar. */
export default function AdminEventsPage() {
  redirect('/flag-skool/calendar')
}
