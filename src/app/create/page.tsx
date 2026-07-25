import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { computeLevel } from '@/lib/gamification'
import { DiscoverTopNav, type DiscoverNavUser } from '@/components/discover/discover-top-nav'
import { CreateFlow } from '@/components/create/create-flow'

export const metadata: Metadata = {
  title: 'Create a community — Flag School',
  description: 'Start your own paid community on Flag School. 14-day free trial.',
}

async function getNavUser(): Promise<DiscoverNavUser> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }))
  if (!user) return null

  const profile = await prisma.profile.findUnique({
    where: { id: user.id },
    select: { full_name: true, handle: true, avatar_url: true, points: true },
  })
  if (!profile) return null
  return {
    name: profile.full_name ?? 'Member',
    handle: profile.handle,
    avatarUrl: profile.avatar_url,
    level: computeLevel(profile.points),
  }
}

export default async function CreatePage() {
  const user = await getNavUser()
  // Creating a community requires an account — send guests to sign up first.
  if (!user) redirect('/signup')

  return (
    <div className="min-h-screen bg-bg">
      <DiscoverTopNav user={user} />
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
        <CreateFlow />
      </main>
    </div>
  )
}
