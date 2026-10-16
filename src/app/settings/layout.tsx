import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { getCommunity, getUserCommunities } from '@/lib/community'
import { computeLevel } from '@/lib/gamification'
import { CommunityTopNav } from '@/components/community/community-top-nav'
import { SettingsNav } from '@/components/settings/settings-nav'

// Login-gated pages: keep them out of search results.
export const metadata: Metadata = { robots: { index: false, follow: false } }

export default async function SettingsLayout({ children }: { children: ReactNode }) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }))
  if (!user) redirect('/login')

  // Settings are account-level: any signed-in user may open them. The top nav
  // shows one of the user's own communities (falling back to the primary one),
  // rather than requiring membership of the primary community.
  const [profile, groups, primary] = await Promise.all([
    prisma.profile.findUnique({ where: { id: user.id } }),
    getUserCommunities(user.id),
    getCommunity(),
  ])
  const { memberOf } = groups
  const navCommunity =
    memberOf[0] ??
    groups.owned[0] ??
    (primary ? { slug: primary.slug, name: primary.name, iconPath: primary.icon_path } : null)
  if (!navCommunity) redirect('/discover')

  const isAdmin = profile?.role === 'admin' || profile?.role === 'creator'

  return (
    <div className="min-h-screen bg-bg">
      <CommunityTopNav
        user={{
          id: user.id,
          name: profile?.full_name ?? 'Member',
          handle: profile?.handle ?? null,
          avatarUrl: profile?.avatar_url ?? null,
          level: computeLevel(profile?.points ?? 0),
          isAdmin,
        }}
        community={{ name: navCommunity.name, slug: navCommunity.slug, iconPath: navCommunity.iconPath }}
        memberCommunities={memberOf}
      />
      <div className="mx-auto grid max-w-4xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-[200px_1fr]">
        <aside>
          <SettingsNav />
        </aside>
        <main className="min-w-0">{children}</main>
      </div>
    </div>
  )
}
