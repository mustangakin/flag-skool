'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { createEvent } from '@/actions/events'
import { Button } from '@/components/ui/button'

type Props = {
  /** Pre-selected day (YYYY-MM-DD) when launched from a specific date. */
  defaultDay?: string
  variant?: 'button' | 'cta'
}

function defaultStart(day?: string): string {
  const base = day ? new Date(`${day}T18:00`) : new Date(Date.now() + 3600_000)
  // datetime-local wants a local ISO string without the timezone suffix.
  const off = base.getTimezoneOffset() * 60_000
  return new Date(base.getTime() - off).toISOString().slice(0, 16)
}

export function EventCreateButton({ defaultDay, variant = 'button' }: Props) {
  const [open, setOpen] = useState(false)

  return (
    <>
      {variant === 'cta' ? (
        <Button onClick={() => setOpen(true)}>Create your first event</Button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex h-9 items-center gap-1.5 rounded-lg bg-accent px-3 text-sm font-semibold text-accent-fg transition-colors hover:bg-accent-hover"
        >
          <span className="text-base leading-none">+</span> Add event
        </button>
      )}
      {open && <EventModal defaultDay={defaultDay} onClose={() => setOpen(false)} />}
    </>
  )
}

function EventModal({ defaultDay, onClose }: { defaultDay?: string; onClose: () => void }) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [location, setLocation] = useState('')
  const [startsAt, setStartsAt] = useState(() => defaultStart(defaultDay))
  const [endsAt, setEndsAt] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  function submit() {
    setError(null)
    if (!startsAt) {
      setError('Choose a start time.')
      return
    }
    startTransition(async () => {
      const res = await createEvent({
        title: title.trim(),
        description: description.trim() || null,
        location: location.trim() || null,
        // datetime-local is local time; convert to a real instant.
        startsAt: new Date(startsAt).toISOString(),
        endsAt: endsAt ? new Date(endsAt).toISOString() : null,
      })
      if (!res.success) {
        setError(res.error)
        return
      }
      router.refresh()
      onClose()
    })
  }

  const inputClass =
    'h-11 w-full rounded-xl border border-border bg-surface-2 px-4 text-sm text-fg focus:border-accent focus:outline-none'

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-3 sm:p-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Create event"
        className="flex max-h-[88vh] w-full max-w-md flex-col overflow-hidden rounded-card border border-border bg-surface shadow-pop"
      >
        <header className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <h2 className="font-bold text-fg">New event</h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="grid size-8 place-items-center rounded-full text-fg-subtle hover:bg-surface-2 hover:text-fg"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="size-5">
              <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
            </svg>
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-fg-muted">Event name</span>
            <input
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value.slice(0, 120))}
              placeholder="e.g. Weekly Q&A call"
              className={inputClass}
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-fg-muted">Description</span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value.slice(0, 2000))}
              rows={3}
              placeholder="What is this event about?"
              className="w-full resize-y rounded-xl border border-border bg-surface-2 px-4 py-3 text-sm text-fg focus:border-accent focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-fg-muted">Location or link</span>
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value.slice(0, 300))}
              placeholder="Zoom link, Google Meet, or a place"
              className={inputClass}
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-fg-muted">Starts</span>
              <input
                type="datetime-local"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
                className={inputClass}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-fg-muted">Ends (optional)</span>
              <input
                type="datetime-local"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
                className={inputClass}
              />
            </label>
          </div>

          {error && <p className="text-sm text-danger">{error}</p>}
        </div>

        <footer className="flex justify-end gap-2 border-t border-border px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-sm font-semibold text-fg-muted hover:bg-surface-2"
          >
            Cancel
          </button>
          <Button onClick={submit} isLoading={isPending}>
            Create event
          </Button>
        </footer>
      </div>
    </div>
  )
}
