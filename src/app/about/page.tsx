import { redirect } from 'next/navigation'
import { PRIMARY_COMMUNITY_SLUG } from '@/lib/community'

/** Legacy single-tenant /about — the community landing is now at /{slug}. */
export default function LegacyAboutPage() {
  redirect(`/${PRIMARY_COMMUNITY_SLUG}`)
}
