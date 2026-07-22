'use client'

import { useEffect } from 'react'
import { touchLastSeen } from '@/actions/presence'

const PING_INTERVAL_MS = 2 * 60 * 1000

/** Fires a throttled presence ping on mount and every 2 minutes while mounted. */
export function PresencePing() {
  useEffect(() => {
    void touchLastSeen()
    const id = setInterval(() => void touchLastSeen(), PING_INTERVAL_MS)
    return () => clearInterval(id)
  }, [])

  return null
}
