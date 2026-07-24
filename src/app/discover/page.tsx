import type { Metadata } from 'next'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { computeLevel } from '@/lib/gamification'
import { getDiscoverCommunities } from '@/lib/discover'
import { DiscoverTopNav, type DiscoverNavUser } from '@/components/discover/discover-top-nav'
import { DiscoverFilters } from '@/components/discover/discover-filters'
import { DiscoverCard } from '@/components/discover/discover-card'

export const metadata: Metadata = {
  title: 'Discover communities — Flag School',
  description: 'Browse and join communities on Flag School.',
}

type PageProps = { searchParams: Promise<{ category?: string; q?: string }> }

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

export default async function DiscoverPage({ searchParams }: PageProps) {
  const { category: rawCategory, q } = await searchParams
  const category = rawCategory ?? 'Trending'
  const query = q ?? ''

  const [user, communities] = await Promise.all([
    getNavUser(),
    getDiscoverCommunities({ category, query }),
  ])

  return (
    <div className="min-h-screen bg-bg">
      <DiscoverTopNav user={user} />

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        <header className="mb-8 text-center">
          <h1 className="text-3xl font-bold tracking-tight text-fg sm:text-4xl">Discover communities</h1>
          <p className="mt-2 text-fg-muted">
            or{' '}
            <Link href="/create" className="font-semibold text-link hover:underline">
              create your own
            </Link>
          </p>
        </header>

        <DiscoverFilters activeCategory={category} initialQuery={query} />

        <div className="mt-8">
          {communities.length === 0 ? (
            <div className="rounded-card border border-dashed border-border py-20 text-center">
              <p className="text-lg font-semibold text-fg">No communities found</p>
              <p className="mt-1 text-sm text-fg-subtle">
                {query || category !== 'Trending'
                  ? 'Try a different search or category.'
                  : 'Be the first to create one.'}
              </p>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {communities.map((community) => (
                <DiscoverCard key={community.id} community={community} />
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
