import Link from 'next/link'
import { BrandCrest } from '@/components/layout/brand-mark'
import { buttonClasses } from '@/components/ui/button-classes'

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-start justify-center bg-bg px-4 py-16 sm:items-center sm:text-center">
      <BrandCrest className="h-28 w-auto" />
      <p className="stat mt-6 text-stat text-fg-subtle">404</p>
      <h1 className="mt-2 text-title-lg text-fg">We couldn&apos;t find that page</h1>
      <p className="mt-2 max-w-md text-fg-muted">
        The link may be old, or the community may have changed its address.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/discover" className={buttonClasses()}>
          Browse communities
        </Link>
        <Link href="/" className={buttonClasses({ variant: 'secondary' })}>
          Go home
        </Link>
      </div>
    </main>
  )
}
