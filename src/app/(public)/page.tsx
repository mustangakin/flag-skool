import Link from 'next/link'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Flag School — Learn from creators who move',
  description:
    'Courses built by African practitioners for builders. Pay with Paystack, learn at your pace.',
}

export default function LandingPage() {
  return (
    <main>
      {/* Hero */}
      <section
        aria-labelledby="hero-heading"
        className="relative overflow-hidden bg-stone-950 px-6 pb-32 pt-24 text-center lg:pb-40 lg:pt-32"
      >
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center_top,_oklch(35%_0.12_60/0.15),_transparent_60%)]" />

        <div className="relative mx-auto max-w-3xl">
          <p className="mb-4 inline-block rounded-full border border-amber-400/30 bg-amber-400/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-amber-400">
            Now open
          </p>
          <h1
            id="hero-heading"
            className="text-5xl font-bold leading-tight tracking-tight text-white sm:text-6xl lg:text-7xl"
          >
            Learn from creators<br />
            <span className="text-amber-400">who move.</span>
          </h1>
          <p className="mt-6 text-lg leading-relaxed text-stone-400 sm:text-xl">
            Courses built by African practitioners. No fluff — just what works.
            Pay with your Nigerian card, bank transfer, or USSD.
          </p>
          <div className="mt-10 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
            <Link
              href="/courses"
              className="inline-flex h-12 items-center justify-center rounded-xl bg-amber-400 px-8 text-sm font-semibold text-stone-950 transition-colors hover:bg-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-stone-950"
            >
              Browse courses
            </Link>
            <Link
              href="/signup"
              className="inline-flex h-12 items-center justify-center rounded-xl border border-stone-700 px-8 text-sm font-medium text-stone-300 transition-colors hover:border-stone-500 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-600 focus-visible:ring-offset-2 focus-visible:ring-offset-stone-950"
            >
              Create free account
            </Link>
          </div>
        </div>
      </section>

      {/* Value props */}
      <section
        aria-labelledby="features-heading"
        className="bg-stone-900 px-6 py-24"
      >
        <div className="mx-auto max-w-5xl">
          <h2
            id="features-heading"
            className="mb-16 text-center text-3xl font-bold tracking-tight text-white"
          >
            Built for how you actually learn
          </h2>
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <article key={f.title} className="rounded-2xl border border-stone-800 bg-stone-950 p-6">
                <span className="text-2xl">{f.icon}</span>
                <h3 className="mt-4 text-base font-semibold text-white">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-stone-400">{f.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
    </main>
  )
}

const FEATURES = [
  {
    icon: '🎬',
    title: 'Video-first courses',
    description: 'Watch at your own pace. Rewind, rewatch, absorb. No scheduled sessions.',
  },
  {
    icon: '💳',
    title: 'Nigerian payments',
    description: 'Pay with your card, bank transfer, or USSD via Paystack. No VPN, no USD required.',
  },
  {
    icon: '📦',
    title: 'Download resources',
    description: 'Templates, assets, and reference files included with each lesson.',
  },
  {
    icon: '📈',
    title: 'Track your progress',
    description: 'Pick up exactly where you left off. See completion at a glance.',
  },
  {
    icon: '🔐',
    title: 'Lifetime access',
    description: 'Pay once, keep the course forever. No subscription traps.',
  },
  {
    icon: '🌍',
    title: 'Made in Africa',
    description: 'Creators who understand the local market, built for the African builder.',
  },
] as const
