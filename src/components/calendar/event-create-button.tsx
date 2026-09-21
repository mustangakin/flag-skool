'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { EventFormModal } from './event-form-modal'

type Props = {
  timeZone: string
  /** Pre-selected day (YYYY-MM-DD) when launched from a specific date. */
  defaultDay?: string
  variant?: 'icon' | 'cta'
}

/** Admin "+" button (or empty-state CTA) that opens the Add event form. */
export function EventCreateButton({ timeZone, defaultDay, variant = 'icon' }: Props) {
  const [open, setOpen] = useState(false)

  return (
    <>
      {variant === 'cta' ? (
        <Button onClick={() => setOpen(true)}>Create your first event</Button>
      ) : (
        <button
          type="button"
          aria-label="Add event"
          title="Add event"
          onClick={() => setOpen(true)}
          className="grid size-9 place-items-center rounded-full text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="size-5" aria-hidden>
            <path d="M12 5v14M5 12h14" strokeLinecap="round" />
          </svg>
        </button>
      )}
      {open && <EventFormModal timeZone={timeZone} defaultDay={defaultDay} onClose={() => setOpen(false)} />}
    </>
  )
}
