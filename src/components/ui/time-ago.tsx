'use client'

import { useEffect, useState } from 'react'
import { relativeFuture, relativeTime } from '@/lib/time'

type TimeAgoProps = {
  iso: string
  mode?: 'past' | 'future'
  className?: string
  suffix?: string
}

function format(iso: string, mode: 'past' | 'future'): string {
  return mode === 'future' ? relativeFuture(iso) : relativeTime(iso)
}

/**
 * Renders a relative timestamp. "Now" differs by a few ms between the server
 * render and client hydration (e.g. 1m → 2m), so the value can mismatch;
 * `suppressHydrationWarning` tolerates that, and a timer keeps it fresh.
 */
export function TimeAgo({ iso, mode = 'past', className, suffix }: TimeAgoProps) {
  const [text, setText] = useState(() => format(iso, mode))

  useEffect(() => {
    let active = true
    const tick = () => {
      if (active) setText(format(iso, mode))
    }
    // Scheduled (not synchronous in the effect body) so state only updates in callbacks.
    const first = setTimeout(tick, 0)
    const id = setInterval(tick, 60_000)
    return () => {
      active = false
      clearTimeout(first)
      clearInterval(id)
    }
  }, [iso, mode])

  return (
    <time dateTime={iso} suppressHydrationWarning className={className}>
      {text}
      {suffix ?? ''}
    </time>
  )
}
