'use client'

import { useTransition } from 'react'
import Link from 'next/link'
import { useState } from 'react'
import { initializePayment } from '@/actions/payments'
import { Button } from '@/components/ui/button'

type PaystackButtonProps = {
  courseId: string
  isEnrolled: boolean
  firstLessonId?: string | null
  courseSlug: string
}

export function PaystackButton({ courseId, isEnrolled, firstLessonId, courseSlug }: PaystackButtonProps) {
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  if (isEnrolled) {
    const href = firstLessonId
      ? `/learn/${courseSlug}/${firstLessonId}`
      : '/dashboard'
    return (
      <Link
        href={href}
        className="inline-flex h-12 w-full items-center justify-center rounded-xl bg-accent px-6 text-sm font-semibold text-fg-subtle transition-colors hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-border"
      >
        Start learning →
      </Link>
    )
  }

  function handleEnroll() {
    setError(null)
    startTransition(async () => {
      const result = await initializePayment(courseId)
      if ('error' in result) {
        setError(result.error)
        return
      }
      window.location.href = result.url
    })
  }

  return (
    <div className="space-y-3">
      <Button
        variant="primary"
        size="lg"
        className="w-full"
        isLoading={isPending}
        onClick={handleEnroll}
      >
        Enroll now
      </Button>

      {error && (
        <p role="alert" className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  )
}
