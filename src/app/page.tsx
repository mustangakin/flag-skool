import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getDiscoverCommunities } from '@/lib/discover'
import { SiteHeader } from '@/components/layout/site-header'
import { DiscoverCard } from '@/components/discover/discover-card'
import { Footer } from '@/components/layout/footer'
import { PayoutLedger } from '@/components/marketing/payout-ledger'
import { buttonClasses } from '@/components/ui/button-classes'
import { ChevronRight } from 'lucide-react'
import { TRIAL_DAYS } from '@/lib/plans'
import { appUrl } from '@/lib/app-url'
import { BASE_OPEN_GRAPH, BRAND_NAME, DEFAULT_DESCRIPTION, PARENT_COMPANY } from '@/lib/seo'
import { JsonLd } from '@/components/seo/json-ld'

export const metadata: Metadata = {
  title: { absolute: `${BRAND_NAME} — Build a paid community & online school in Africa` },
  description: DEFAULT_DESCRIPTION,
  alternates: { canonical: '/' },
  openGraph: {
    ...BASE_OPEN_GRAPH,
    url: '/',
    title: `${BRAND_NAME} — Build a paid community & online school in Africa`,
    description: DEFAULT_DESCRIPTION,
  },
}

function homeJsonLd() {
  const base = appUrl()
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      '@id': `${base}/#organization`,
      name: BRAND_NAME,
      url: base,
      logo: `${base}/apple-icon.png`,
      description: DEFAULT_DESCRIPTION,
      areaServed: 'Africa',
      parentOrganization: { '@type': 'Organization', name: PARENT_COMPANY },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      '@id': `${base}/#website`,
      name: BRAND_NAME,
      url: base,
      inLanguage: 'en-NG',
      publisher: { '@id': `${base}/#organization` },
      potentialAction: {
        '@type': 'SearchAction',
        target: { '@type': 'EntryPoint', urlTemplate: `${base}/discover?q={search_term_string}` },
        'query-input': 'required name=search_term_string',
      },
    },
  ]
}

const STEPS = [
  {
    title: 'Set up in an afternoon',
    description:
      'Your community comes with a feed, a classroom for courses, a calendar for live sessions and a member directory. Name it, add a cover, invite your first people.',
  },
  {
    title: 'Teach and bring people together',
    description:
      'Post lessons with video and notes, run discussions, host live events. Levels and a leaderboard reward members who show up and learn.',
  },
  {
    title: 'Charge in naira',
    description:
      'Set a monthly price. Members pay by card, bank transfer or USSD through Paystack, and payouts go straight to your bank account.',
  },
] as const

// The hero ledger's worked example, computed from real plan prices.
const EXAMPLE = { members: 40, priceKobo: 500_000, planId: 'basic' } as const

export default async function HomePage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }))
  // Signed-in members go straight to their communities.
  if (user) redirect('/discover')

  const communities = await getDiscoverCommunities()
  const featured = communities.slice(0, 8)

  return (
    <div className="min-h-screen bg-bg">
      <JsonLd data={homeJsonLd()} />
      <SiteHeader user={null} />

      <main>
        {/* Hero: left-aligned promise, right: a worked naira example */}
        <section aria-labelledby="hero-heading" className="mx-auto max-w-6xl px-4 pb-16 pt-12 sm:px-6 sm:pt-20 lg:pb-24">
          <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-16">
            <div className="lg:col-span-7">
              <p className="eyebrow">The Skool alternative, built for Africa</p>
              <h1 id="hero-heading" className="mt-4 text-balance text-display-xl text-fg">
                <span className="block">Teach what you know.</span>
                <span className="block">Get paid in naira.</span>
              </h1>
              <p className="mt-5 max-w-xl text-pretty text-lg leading-relaxed text-fg-muted">
                {BRAND_NAME} puts your community, courses and live events in one place, so you stop juggling
                WhatsApp groups, Google Drive links and bank-transfer screenshots.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
                <Link href="/create" className={buttonClasses({ size: 'lg' })}>
                  Start your free trial
                </Link>
                <Link
                  href="/discover"
                  className="inline-flex items-center gap-1 text-sm font-semibold text-fg transition-colors hover:text-link"
                >
                  Browse communities
                  <ChevronRight size={16} aria-hidden />
                </Link>
              </div>
              <p className="mt-4 text-sm text-fg-subtle tabular-nums">
                {TRIAL_DAYS} days free · No charge today · Cancel anytime
              </p>
            </div>

            <div className="lg:col-span-5">
              <PayoutLedger {...EXAMPLE} />
            </div>
          </div>
        </section>

        {/* How it works: rows, not three identical cards */}
        <section aria-labelledby="how-heading" className="border-t border-border">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:gap-16 lg:py-24">
            <div className="lg:col-span-4">
              <h2 id="how-heading" className="text-balance font-display text-display-lg text-fg">
                From a group chat to a paid community
              </h2>
            </div>
            <ol className="divide-y divide-border border-y border-border lg:col-span-8">
              {STEPS.map((step, i) => (
                <li key={step.title} className="grid gap-2 py-6 sm:grid-cols-[4rem_1fr] sm:gap-6">
                  <span className="stat text-title-md text-fg-subtle">{String(i + 1).padStart(2, '0')}</span>
                  <div>
                    <h3 className="text-title-md font-semibold text-fg">{step.title}</h3>
                    <p className="mt-2 max-w-prose text-fg-muted">{step.description}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Real communities, when there are some */}
        {featured.length > 0 && (
          <section aria-labelledby="featured-heading" className="border-t border-border">
            <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
              <div className="mb-8 flex items-end justify-between gap-4">
                <div>
                  <h2 id="featured-heading" className="font-display text-title-lg text-fg">
                    Communities on {BRAND_NAME}
                  </h2>
                  <p className="mt-1.5 text-fg-muted">Join one today: AI, business, creative skills and more.</p>
                </div>
                <Link
                  href="/discover"
                  className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-fg transition-colors hover:text-link"
                >
                  Browse all
                  <ChevronRight size={16} aria-hidden />
                </Link>
              </div>

              <div className="scrollbar-none -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
                {featured.map((community) => (
                  <div key={community.id} className="w-[17rem] shrink-0 snap-start sm:w-[19rem]">
                    <DiscoverCard community={community} />
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Closing call to action: plain, left-aligned, one button */}
        <section className="border-t border-border bg-surface">
          <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-16 sm:px-6 md:flex-row md:items-end md:justify-between lg:py-20">
            <div>
              <h2 className="text-balance font-display text-display-lg text-fg">Open your doors this week.</h2>
              <p className="mt-3 max-w-md text-fg-muted">
                Start free for {TRIAL_DAYS} days. Your first members can join the same day.
              </p>
            </div>
            <Link href="/create" className={`self-start md:self-auto ${buttonClasses({ size: 'lg' })}`}>
              Start your free trial
            </Link>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}
