'use client'

import { useEffect, useState } from 'react'
import { shortTime, timeZoneCity } from '@/lib/event-details'

const TICK_MS = 15_000

/** "8:18pm Lagos time" — the viewer's current time, kept fresh. */
export function LiveClock({ timeZone }: { timeZone: string }) {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), TICK_MS)
    return () => clearInterval(id)
  }, [])

  return (
    // Server and browser render a few seconds apart, so the minute can differ.
    <span suppressHydrationWarning>
      {shortTime(now, timeZone)} {timeZoneCity(timeZone)} time
    </span>
  )
}
