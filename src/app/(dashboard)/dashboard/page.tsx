import { redirect } from 'next/navigation'

/** The dashboard is superseded by the community home. Redirect for old links. */
export default function DashboardPage() {
  redirect('/community')
}
