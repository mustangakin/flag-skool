'use client'

import { useState } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { EventFormModal } from './event-form-modal'

type Props = {
  timeZone: string
  /** Pre-selected day (YYYY-MM-DD) when launched from a specific date. */
  defaultDay?: string
  variant?: 'icon' | 'cta'
}

/** Admin "Add event" button (or empty-state CTA) that opens the event form. */
export function EventCreateButton({ timeZone, defaultDay, variant = 'icon' }: Props) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <Button
        size={variant === 'cta' ? 'md' : 'sm'}
        variant={variant === 'cta' ? 'primary' : 'secondary'}
        onClick={() => setOpen(true)}
      >
        <Plus size={16} aria-hidden />
        {variant === 'cta' ? 'Create your first event' : 'Add event'}
      </Button>
      {open && <EventFormModal timeZone={timeZone} defaultDay={defaultDay} onClose={() => setOpen(false)} />}
    </>
  )
}
