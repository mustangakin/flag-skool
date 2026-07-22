import type { ReactNode } from 'react'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { getCommunity, isActiveMember } from '@/lib/community'
import { computeLevel } from '@/lib/gamification'
import { CommunityTopNav } from '@/components/community/community-top-nav'
import { CommunityTabs } from '@/components/community/community-tabs'
import { PresencePing } from '@/components/community/presence-ping'

export default async function CommunityLayout({ children }: { children: ReactNode }) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }))

  if (!user) redirect('/login')

  const community = await getCommunity()
  if (!community) redirect('/')

  const [profile, membership] = await Promise.all([
    prisma.profile.findUnique({ where: { id: user.id } }),
    prisma.membership.findUnique({
      where: { community_id_user_id: { community_id: community.id, user_id: user.id } },
    }),
  ])

  if (!isActiveMember(membership)) redirect('/about')

  const isAdmin = profile?.role === 'admin' || profile?.role === 'creator'

  return (
    <div className="min-h-screen bg-bg">
      <PresencePing />
      <CommunityTopNav
        user={{
          name: profile?.full_name ?? 'Member',
          handle: profile?.handle ?? null,
          avatarUrl: profile?.avatar_url ?? null,
          level: computeLevel(profile?.points ?? 0),
          isAdmin,
        }}
        community={{ name: community.name, slug: community.slug }}
      />
      <CommunityTabs />
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">{children}</main>
    </div>
  )
}
