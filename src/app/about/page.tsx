import type { Metadata } from 'next'
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { SiteHeader } from '@/components/layout/site-header'
import { Footer } from '@/components/layout/footer'
import { buttonClasses } from '@/components/ui/button-classes'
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
  { title: 'Create', description: 'Set up a community with a feed, a classroom and a member directory in one sitting.' },
  { title: 'Grow', description: 'Invite your audience, run discussions, and turn followers into members.' },
  { title: 'Earn', description: 'Set a monthly price and get paid every time someone joins.' },
] as const

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-bg">
      <JsonLd data={aboutJsonLd()} />
      <SiteHeader user={null} />

      <main>
        <section aria-labelledby="about-heading" className="mx-auto max-w-6xl px-4 pb-16 pt-12 sm:px-6 sm:pt-20">
          <div className="max-w-3xl">
            <p className="eyebrow">About {BRAND_NAME}</p>
            <h1 id="about-heading" className="mt-4 text-balance text-display-lg text-fg">
              Helping African creators turn what they know into a living.
            </h1>
            <p className="mt-6 max-w-2xl text-pretty text-lg leading-relaxed text-fg-muted">
              {BRAND_NAME} is an online school and paid community platform built for creators in Africa: the Skool
              alternative made for how we pay and learn here. Discussions, lessons and payments live in one place, so
              you spend your time teaching instead of stitching tools together.
            </p>
            <p className="mt-4 max-w-2xl text-pretty leading-relaxed text-fg-muted">
              Whether you run an AI community, teach a trade or coach a business, members join in naira and learn at
              their own pace. {BRAND_NAME} is a product of {PARENT_COMPANY}, and we are in early beta. Thank you for
              helping us shape it.
            </p>
          </div>
        </section>

        <section aria-labelledby="pillars-heading" className="border-t border-border">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:gap-16 lg:py-20">
            <h2 id="pillars-heading" className="font-display text-title-lg text-fg lg:col-span-4">
              What you get
            </h2>
            <dl className="divide-y divide-border border-y border-border lg:col-span-8">
              {PILLARS.map((pillar) => (
                <div key={pillar.title} className="grid gap-2 py-6 sm:grid-cols-[12rem_1fr] sm:gap-8">
                  <dt className="text-title-sm font-semibold text-fg">{pillar.title}</dt>
                  <dd className="text-fg-muted">{pillar.description}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section aria-labelledby="how-heading" className="border-t border-border">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:gap-16 lg:py-20">
            <h2 id="how-heading" className="font-display text-title-lg text-fg lg:col-span-4">
              How it works
            </h2>
            <div className="lg:col-span-8">
              <ol className="divide-y divide-border border-y border-border">
                {STEPS.map((step, i) => (
                  <li key={step.title} className="grid grid-cols-[3rem_1fr] gap-4 py-5">
                    <span className="stat text-title-md text-fg-subtle">{String(i + 1).padStart(2, '0')}</span>
                    <div>
                      <h3 className="font-semibold text-fg">{step.title}</h3>
                      <p className="mt-1 text-fg-muted">{step.description}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-4">
                <Link href="/create" className={buttonClasses({ size: 'lg' })}>
                  Create your community
                </Link>
                <Link
                  href="/discover"
                  className="inline-flex items-center gap-1 text-sm font-semibold text-fg transition-colors hover:text-link"
                >
                  Discover communities
                  <ChevronRight size={16} aria-hidden />
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  )
}
