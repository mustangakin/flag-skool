import 'server-only'

import { getCommunityAdminRole, getNavCommunity, getUserCommunities } from '@/lib/community'
import { can } from '@/lib/community-roles'
import { computeLevel } from '@/lib/gamification'
import { getNavUser } from '@/lib/nav-user'
import { CommunityTopNav } from '@/components/community/community-top-nav'
import { SiteHeader } from '@/components/layout/site-header'

/**
 * Header for account pages (profile, settings). These belong to the person, not
 * a community, so they never redirect: show the nav of a community the user is
 * in, or the plain site header for someone who hasn't joined one yet.
 */
export async function AccountHeader({ userId }: { userId: string }) {
  const [navUser, groups] = await Promise.all([getNavUser(userId), getUserCommunities(userId)])
  const user = navUser ?? { id: userId, name: 'Member', handle: null, avatarUrl: null, level: computeLevel(0) }

  const community = await getNavCommunity(userId, groups)
  if (!community) return <SiteHeader user={user} />

  const role = await getCommunityAdminRole(community, userId)
  return (
    <CommunityTopNav
      user={{ ...user, isAdmin: can(role, 'manage') }}
      community={{ name: community.name, slug: community.slug, iconPath: community.icon_path }}
      memberCommunities={groups.memberOf}
    />
  )
}
