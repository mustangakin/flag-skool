import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getCommunityBySlug, getCommunityAdminRole, getViewerProfile } from '@/lib/community'
import { hasRole } from '@/lib/community-roles'
import { CommunityAbout } from '@/components/community/about/community-about'

type PageProps = {
  params: Promise<{ communitySlug: string }>
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { communitySlug } = await params
  const community = await getCommunityBySlug(communitySlug)
  return { title: community ? `About — ${community.name}` : 'About' }
}

/** The About tab for members (the (member) layout has already checked membership). */
export default async function MemberAboutPage({ params }: PageProps) {
  const { communitySlug } = await params
  const community = await getCommunityBySlug(communitySlug)
  if (!community) notFound()

  const viewer = await getViewerProfile()
  const role = viewer ? await getCommunityAdminRole(community, viewer.id) : null
  const isAdmin = hasRole(role, 'admin')

  return <CommunityAbout community={community} isAdmin={isAdmin} />
}
