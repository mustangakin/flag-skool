import { redirect } from 'next/navigation'

/** Retired: the admin overview is now the Dashboard tab of the community settings modal. */
export default function AdminOverviewPage() {
  redirect('/community?settings=dashboard')
}
