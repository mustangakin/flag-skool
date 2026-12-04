import type { Metadata } from 'next'
import Link from 'next/link'
import { BrandMark } from '@/components/layout/brand-mark'
import { buttonClasses } from '@/components/ui/button-classes'

export const metadata: Metadata = {
  title: 'Sign-in failed',
  robots: { index: false },
}

export default function AuthErrorPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <BrandMark className="mb-10" />
        <h1 className="text-title-lg text-fg">We couldn&apos;t sign you in</h1>
        <p className="mt-1.5 text-sm text-fg-muted">
          The sign-in link may have expired, or the request was cancelled. Please try again.
        </p>
        <div className="mt-8 flex flex-col gap-3">
          <Link href="/login" className={`${buttonClasses()} w-full`}>
            Back to sign in
          </Link>
          <Link href="/" className={`${buttonClasses({ variant: 'ghost' })} w-full`}>
            Go to home page
          </Link>
        </div>
      </div>
    </main>
  )
}
