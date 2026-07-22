'use client'

import { useEffect } from 'react'

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-bg px-4 text-center">
      <p className="text-5xl font-bold text-danger">!</p>
      <h1 className="mt-4 text-xl font-bold text-fg">Something went wrong</h1>
      <p className="mt-2 text-fg-muted">An unexpected error occurred. Try refreshing the page.</p>
      <button
        onClick={reset}
        className="mt-6 inline-flex h-11 items-center rounded-xl bg-surface-2 px-6 text-sm font-semibold text-fg transition-colors hover:bg-surface-2"
      >
        Try again
      </button>
    </main>
  )
}
