import { redirect } from 'next/navigation'

/** Retired: the admin overview is now the Dashboard tab of the community settings modal. */
export default function AdminOverviewPage() {
  redirect('/flag-skool/community?settings=dashboard')
}
