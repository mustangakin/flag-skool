'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { RotateCcw } from 'lucide-react'
import { BrandCrest } from '@/components/layout/brand-mark'
import { buttonClasses } from '@/components/ui/button-classes'

type ErrorScreenProps = {
  error: Error & { digest?: string }
  reset: () => void
}

/** Shared body for route error boundaries: what happened, what to do, a reference to quote. */
export function ErrorScreen({ error, reset }: ErrorScreenProps) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <main className="flex min-h-[70vh] flex-col items-start justify-center px-4 py-16 sm:items-center sm:text-center">
      <BrandCrest className="h-28 w-auto" />
      <h1 className="mt-6 text-title-lg text-fg">Something went wrong on our side</h1>
      <p className="mt-2 max-w-md text-fg-muted">
        Your work is safe. Try again, and if it keeps happening, send us the reference below.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <button type="button" onClick={reset} className={buttonClasses()}>
          <RotateCcw size={16} aria-hidden />
          Try again
        </button>
        <Link href="/" className={buttonClasses({ variant: 'secondary' })}>
          Go home
        </Link>
      </div>
      {error.digest && (
        <p className="mt-6 text-caption text-fg-subtle">
          Reference: <span className="font-mono">{error.digest}</span>
        </p>
      )}
    </main>
  )
}
