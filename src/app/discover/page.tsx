import type { Metadata } from 'next'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { getUserCommunities, mergeUserCommunities, type SwitcherCommunity } from '@/lib/community'
import { getDiscoverCommunities } from '@/lib/discover'
import { CREATORS_NETWORK_SLUG } from '@/lib/creators-network'
import { BASE_OPEN_GRAPH } from '@/lib/seo'
import { SiteHeader } from '@/components/layout/site-header'
import { getNavUser } from '@/lib/nav-user'
import { DiscoverFilters } from '@/components/discover/discover-filters'
import { DiscoverCard } from '@/components/discover/discover-card'
import { YourCommunities } from '@/components/community/your-communities'
import { PageHeader } from '@/components/ui/page-header'
import { EmptyState } from '@/components/ui/empty-state'
import { buttonClasses } from '@/components/ui/button-classes'
import { Compass } from 'lucide-react'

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
    getDiscoverCommunities({ category, query, viewerId: user?.id ?? null }),
    user
      ? getUserCommunities(user.id).then((groups) =>
          // The creators' network lives in the sidebar only, not on Discover.
          mergeUserCommunities(groups).filter((c) => c.slug !== CREATORS_NETWORK_SLUG),
        )
      : Promise.resolve([] as SwitcherCommunity[]),
  ])

  return (
    <div className="min-h-screen bg-bg">
      <SiteHeader user={navUser} />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <PageHeader
          className="mb-6"
          title="Discover communities"
          description="Courses, live sessions and people who are learning the same thing as you."
          actions={
            <Link href="/create" className={buttonClasses({ variant: 'secondary', size: 'sm' })}>
              Create your own
            </Link>
          }
        />

        {/* Signed-in users see their own communities above the directory (default view only),
            including unlisted ones they created that aren't in the directory. */}
        {isDefaultView && <YourCommunities communities={yourCommunities} />}

        <DiscoverFilters activeCategory={category} initialQuery={query} />

        <div className="mt-8">
          {communities.length === 0 ? (
            <div className="rounded-card border border-dashed border-border-strong">
              <EmptyState
                icon={Compass}
                title={query || category !== 'Trending' ? 'No communities match that' : 'No public communities yet'}
                description={
                  query || category !== 'Trending'
                    ? 'Try a broader word, or pick a different category.'
                    : 'Be the first: set yours up in an afternoon and share the link.'
                }
                action={
                  <Link href="/create" className={buttonClasses({ size: 'sm' })}>
                    Create a community
                  </Link>
                }
              />
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
              {communities.map((community, i) => (
                <DiscoverCard key={community.id} community={community} isPriority={i === 0} />
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
