import { SiteHeader } from '@/components/layout/site-header'
import { getCurrentNavUser } from '@/lib/nav-user'

/** Site header for pages that don't already load the viewer: resolves them per request. */
export async function Navbar() {
  const user = await getCurrentNavUser()
  return <SiteHeader user={user} />
}
