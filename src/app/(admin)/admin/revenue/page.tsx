import { redirect } from 'next/navigation'

/** Retired: revenue now lives in the Dashboard tab of the community settings modal. */
export default function AdminRevenuePage() {
  redirect('/flag-skool/community?settings=dashboard')
}
