import type { Metadata } from 'next'
import Link from 'next/link'
import { JsonLd } from '@/components/seo/json-ld'
import { appUrl } from '@/lib/app-url'
import { PLATFORM_PLANS, TRIAL_DAYS } from '@/lib/plans'
import { BASE_OPEN_GRAPH, BRAND_NAME, PARENT_COMPANY } from '@/lib/seo'

const ABOUT_TITLE = `About ${BRAND_NAME} — the Skool alternative built for Africa`
const ABOUT_DESCRIPTION =
  'Flag Skool is the online school and paid community platform for African creators: run an AI community, sell courses online in Nigeria, and get paid in naira with Paystack.'

export const metadata: Metadata = {
  title: { absolute: ABOUT_TITLE },
  description: ABOUT_DESCRIPTION,
  alternates: { canonical: '/about' },
  openGraph: { ...BASE_OPEN_GRAPH, url: '/about', title: ABOUT_TITLE, description: ABOUT_DESCRIPTION },
}

function aboutJsonLd() {
  const base = appUrl()
  return {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: BRAND_NAME,
    url: base,
    description: ABOUT_DESCRIPTION,
    applicationCategory: 'EducationalApplication',
    operatingSystem: 'Web',
    audience: { '@type': 'Audience', audienceType: 'Creators, coaches and educators in Africa' },
    offers: Object.values(PLATFORM_PLANS).map((plan) => ({
      '@type': 'Offer',
      name: `${plan.name} plan (${TRIAL_DAYS}-day free trial)`,
      price: (plan.monthlyKobo / 100).toFixed(2),
      priceCurrency: 'NGN',
    })),
    publisher: { '@type': 'Organization', name: PARENT_COMPANY },
  }
}

const PILLARS = [
  {
    title: 'Community first',
    description:
      'A feed, members directory, and live events keep your people talking — not scattered across group chats.',
  },
  {
    title: 'An online school built in',
    description:
      'Every community gets a classroom. Teach anything from AI tools to your craft, organise lessons into courses, and track member progress.',
  },
  {
    title: 'Paid in naira',
    description:
      'Charge for access and sell courses online with Paystack — cards, bank transfer, and USSD. No dollar card needed on either side.',
  },
] as const

const STEPS = [
  { title: 'Create', description: 'Spin up a community in minutes with a feed, classroom, and members.' },
  { title: 'Grow', description: 'Invite your audience, run discussions, and turn followers into members.' },
  { title: 'Earn', description: 'Set a monthly price and get paid every time someone joins.' },
] as const

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-bg">
      <JsonLd data={aboutJsonLd()} />
      <header className="border-b border-border">
        <nav aria-label="Main navigation" className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="text-lg font-extrabold tracking-tight text-fg">
            {BRAND_NAME}
          </Link>
          <div className="flex items-center gap-4 text-sm font-semibold">
            <Link href="/discover" className="text-fg-muted transition-colors hover:text-fg">
              Discover
            </Link>
            <Link href="/login" className="text-fg-muted transition-colors hover:text-fg">
              Log in
            </Link>
          </div>
        </nav>
      </header>

      <main>
        <section aria-labelledby="about-heading" className="px-4 pb-14 pt-16 sm:px-6 sm:pt-24">
          <div className="mx-auto max-w-3xl">
            <p className="text-xs font-bold uppercase tracking-widest text-accent">About us</p>
            <h1
              id="about-heading"
              className="mt-3 text-balance text-4xl font-extrabold leading-[1.05] tracking-tight text-fg sm:text-5xl"
            >
              Helping African creators turn what they know into a living.
            </h1>
            <p className="mt-6 text-pretty text-lg leading-relaxed text-fg-muted">
              Flag Skool is an online school and paid community platform built for creators in Africa — think of
              it as the Skool alternative made for how we pay and learn here. We bring your discussions, lessons,
              and payments into one place, so you can spend your time teaching instead of stitching tools together.
            </p>
            <p className="mt-4 text-pretty leading-relaxed text-fg-muted">
              Whether you run an AI community, teach a trade, or coach a business, members join in naira and learn
              at their own pace. Flag Skool is a product of Flagwares. We are in early beta — thank you for helping
              us shape it.
            </p>
          </div>
        </section>

        <section aria-labelledby="pillars-heading" className="border-y border-border bg-surface px-4 py-14 sm:px-6">
          <div className="mx-auto max-w-5xl">
            <h2 id="pillars-heading" className="text-2xl font-bold tracking-tight text-fg sm:text-3xl">
              What you get
            </h2>
            <div className="mt-8 grid gap-6 sm:grid-cols-3">
              {PILLARS.map((pillar) => (
                <article key={pillar.title} className="rounded-card border border-border bg-bg p-6 shadow-card">
                  <h3 className="text-lg font-bold text-fg">{pillar.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-fg-muted">{pillar.description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section aria-labelledby="how-heading" className="px-4 py-14 sm:px-6">
          <div className="mx-auto max-w-3xl">
            <h2 id="how-heading" className="text-2xl font-bold tracking-tight text-fg sm:text-3xl">
              How it works
            </h2>
            <ol className="mt-8 space-y-6">
              {STEPS.map((step, i) => (
                <li key={step.title} className="flex gap-4">
                  <span
                    aria-hidden
                    className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-bold text-accent-fg"
                  >
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="font-bold text-fg">{step.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-fg-muted">{step.description}</p>
                  </div>
                </li>
              ))}
            </ol>

            <div className="mt-12 flex flex-col gap-3 sm:flex-row">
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
          </div>
        </section>
      </main>
    </div>
  )
}
