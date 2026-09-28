import type { Metadata } from 'next'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { computeLevel } from '@/lib/gamification'
import { getUserCommunities, mergeUserCommunities, type SwitcherCommunity } from '@/lib/community'
import { getDiscoverCommunities } from '@/lib/discover'
import { BASE_OPEN_GRAPH } from '@/lib/seo'
import { DiscoverTopNav, type DiscoverNavUser } from '@/components/discover/discover-top-nav'
import { DiscoverFilters } from '@/components/discover/discover-filters'
import { DiscoverCard } from '@/components/discover/discover-card'
import { YourCommunities } from '@/components/community/your-communities'

type PageProps = { searchParams: Promise<{ category?: string; q?: string }> }

const DISCOVER_TITLE = 'Discover online communities & courses'
const DISCOVER_DESCRIPTION =
  'Browse and join online communities on Flag Skool — AI communities, business, creative skills and more. Learn from African creators and pay in naira.'

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const { category, q } = await searchParams
  return {
    title: DISCOVER_TITLE,
    description: DISCOVER_DESCRIPTION,
    alternates: { canonical: '/discover' },
    openGraph: { ...BASE_OPEN_GRAPH, url: '/discover', title: DISCOVER_TITLE, description: DISCOVER_DESCRIPTION },
    // Filtered/search views are thin duplicates of the main listing.
    ...(category || q ? { robots: { index: false, follow: true } } : {}),
  }
}

async function getNavUser(userId: string): Promise<DiscoverNavUser> {
  const profile = await prisma.profile.findUnique({
    where: { id: userId },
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
  const isDefaultView = category === 'Trending' && !query

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }))

  const [navUser, communities, yourCommunities] = await Promise.all([
    user ? getNavUser(user.id) : Promise.resolve(null),
    getDiscoverCommunities({ category, query }),
    user
      ? getUserCommunities(user.id).then(mergeUserCommunities)
      : Promise.resolve([] as SwitcherCommunity[]),
  ])

  return (
    <div className="min-h-screen bg-bg">
      <DiscoverTopNav user={navUser} />

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        {/* Signed-in users see their own communities first (default view only),
            including unlisted ones they created that aren't in the directory. */}
        {isDefaultView && <YourCommunities communities={yourCommunities} />}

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
