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
        className="relative overflow-hidden bg-bg px-6 pb-32 pt-24 text-center lg:pb-40 lg:pt-32"
      >
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center_top,_oklch(35%_0.12_60/0.15),_transparent_60%)]" />

        <div className="relative mx-auto max-w-3xl">
          <p className="mb-4 inline-block rounded-full border border-accent/30 bg-accent/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-accent">
            Now open
          </p>
          <h1
            id="hero-heading"
            className="text-5xl font-bold leading-tight tracking-tight text-fg sm:text-6xl lg:text-7xl"
          >
            Learn from creators<br />
            <span className="text-accent">who move.</span>
          </h1>
          <p className="mt-6 text-lg leading-relaxed text-fg-muted sm:text-xl">
            A community for African builders — courses, discussion, and live
            sessions in one place. Pay with your Nigerian card, bank transfer, or USSD.
          </p>
          <div className="mt-10 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
            <Link
              href="/about"
              className="inline-flex h-12 items-center justify-center rounded-xl bg-accent px-8 text-sm font-semibold text-accent-fg transition-colors hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
            >
              Explore Flag Skool
            </Link>
            <Link
              href="/signup"
              className="inline-flex h-12 items-center justify-center rounded-xl border border-border px-8 text-sm font-medium text-fg-muted transition-colors hover:border-border hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border focus-visible:ring-offset-2 focus-visible:ring-offset-border"
            >
              Create free account
            </Link>
          </div>
        </div>
      </section>

      {/* Value props */}
      <section
        aria-labelledby="features-heading"
        className="bg-surface px-6 py-24"
      >
        <div className="mx-auto max-w-5xl">
          <h2
            id="features-heading"
            className="mb-16 text-center text-3xl font-bold tracking-tight text-fg"
          >
            Built for how you actually learn
          </h2>
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <article key={f.title} className="rounded-2xl border border-border bg-bg p-6">
                <span className="text-2xl">{f.icon}</span>
                <h3 className="mt-4 text-base font-semibold text-fg">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-fg-muted">{f.description}</p>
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
