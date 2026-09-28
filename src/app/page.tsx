import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getDiscoverCommunities } from '@/lib/discover'
import { DISCOVER_CATEGORIES } from '@/lib/discover-categories'
import { DiscoverTopNav } from '@/components/discover/discover-top-nav'
import { DiscoverCard } from '@/components/discover/discover-card'
import { Footer } from '@/components/layout/footer'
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
      logo: `${base}/apple-icon`,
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
    icon: '🚀',
    title: 'Create',
    description: 'Spin up your community and online school in minutes — feed, classroom, calendar, and members, all set up for you.',
  },
  {
    icon: '🌱',
    title: 'Grow',
    description: 'Invite your people, run discussions and live events, teach courses — from AI skills to your craft — and turn followers into a real community.',
  },
  {
    icon: '💸',
    title: 'Earn',
    description: 'Charge for access and sell courses online, paid in naira with Paystack. Keep the lion’s share — as low as a 2.9% transaction fee on Pro.',
  },
] as const

export default async function HomePage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }))
  // Signed-in members go straight to their communities.
  if (user) redirect('/discover')

  const communities = await getDiscoverCommunities()
  const featured = communities.slice(0, 8)
  const membersTotal = communities.reduce((sum, c) => sum + c.memberCount, 0)

  const stats = [
    { value: `${communities.length}`, label: communities.length === 1 ? 'Community' : 'Communities' },
    { value: `${membersTotal.toLocaleString()}+`, label: 'Members' },
    { value: `${DISCOVER_CATEGORIES.length}`, label: 'Categories' },
  ]

  return (
    <div className="min-h-screen bg-bg">
      <JsonLd data={homeJsonLd()} />
      <DiscoverTopNav user={null} />

      {/* Hero */}
      <section aria-labelledby="hero-heading" className="relative overflow-hidden px-4 pb-16 pt-16 sm:px-6 sm:pb-24 sm:pt-24">
        <div
          aria-hidden
          className="absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_at_center_top,_color-mix(in_oklch,var(--color-accent)_18%,transparent),_transparent_65%)]"
        />
        <div className="relative mx-auto max-w-3xl text-center">
          <p className="mb-5 inline-flex items-center gap-2 rounded-pill border border-border bg-surface px-4 py-1.5 text-xs font-semibold text-fg-muted shadow-card">
            <span className="size-1.5 rounded-full bg-success" />
            The Skool alternative built for African creators
          </p>
          <h1 id="hero-heading" className="text-balance text-4xl font-extrabold leading-[1.05] tracking-tight text-fg sm:text-6xl">
            Build a community around your{' '}
            <span className="bg-gradient-to-r from-accent to-link bg-clip-text text-transparent">passion</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-pretty text-lg leading-relaxed text-fg-muted">
            Flag Skool is the online school and paid community platform for Africa. Teach what you know — from AI
            to your craft — run discussions and live events, and get paid in naira, all in one place.
          </p>
          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/create"
              className="inline-flex h-12 items-center justify-center rounded-xl bg-accent px-8 text-sm font-bold uppercase tracking-wide text-accent-fg shadow-pop transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
            >
              Create your community
            </Link>
            <Link
              href="/discover"
              className="inline-flex h-12 items-center justify-center rounded-xl border border-border-strong px-8 text-sm font-semibold text-fg transition-colors hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-strong focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
            >
              Discover communities
            </Link>
          </div>
          <p className="mt-4 text-xs text-fg-subtle">
            {TRIAL_DAYS}-day free trial · No charge today · Cancel anytime
          </p>

          {/* Stat band */}
          <dl className="mx-auto mt-12 grid max-w-lg grid-cols-3 gap-4">
            {stats.map((s) => (
              <div key={s.label} className="rounded-card border border-border bg-surface px-3 py-4 shadow-card">
                <dt className="text-2xl font-extrabold tracking-tight text-fg sm:text-3xl">{s.value}</dt>
                <dd className="mt-0.5 text-xs font-medium text-fg-subtle">{s.label}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Community carousel */}
      {featured.length > 0 && (
        <section aria-labelledby="featured-heading" className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
          <div className="mb-6 flex items-end justify-between gap-4">
            <div>
              <h2 id="featured-heading" className="text-2xl font-bold tracking-tight text-fg sm:text-3xl">
                See what people are building
              </h2>
              <p className="mt-1 text-sm text-fg-muted">Real communities you can join today — AI, business, creative skills and more.</p>
            </div>
            <Link href="/discover" className="shrink-0 text-sm font-semibold text-link hover:underline">
              Browse all →
            </Link>
          </div>

          <div className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 sm:mx-0 sm:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {featured.map((community) => (
              <div key={community.id} className="w-[17rem] shrink-0 snap-start sm:w-[19rem]">
                <DiscoverCard community={community} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* How it works */}
      <section aria-labelledby="how-heading" className="border-y border-border bg-surface px-4 py-16 sm:px-6 sm:py-20">
        <div className="mx-auto max-w-5xl">
          <h2 id="how-heading" className="text-center text-2xl font-bold tracking-tight text-fg sm:text-3xl">
            Everything you need to go from idea to income
          </h2>
          <div className="mt-12 grid gap-6 sm:grid-cols-3">
            {STEPS.map((step, i) => (
              <article key={step.title} className="relative rounded-card border border-border bg-bg p-6 shadow-card">
                <span className="absolute right-5 top-5 text-sm font-bold text-fg-subtle/40">0{i + 1}</span>
                <span className="text-3xl">{step.icon}</span>
                <h3 className="mt-4 text-lg font-bold text-fg">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-fg-muted">{step.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="px-4 py-20 sm:px-6">
        <div className="relative mx-auto max-w-4xl overflow-hidden rounded-[1.75rem] border border-border bg-surface px-6 py-14 text-center shadow-pop">
          <div
            aria-hidden
            className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_color-mix(in_oklch,var(--color-accent)_16%,transparent),_transparent_70%)]"
          />
          <div className="relative">
            <h2 className="text-3xl font-extrabold tracking-tight text-fg sm:text-4xl">Your community is waiting</h2>
            <p className="mx-auto mt-3 max-w-md text-fg-muted">
              Start free today. Bring your people together and get paid for what you know.
            </p>
            <Link
              href="/create"
              className="mt-8 inline-flex h-12 items-center justify-center rounded-xl bg-accent px-8 text-sm font-bold uppercase tracking-wide text-accent-fg shadow-pop transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
            >
              Create your community
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  )
}
