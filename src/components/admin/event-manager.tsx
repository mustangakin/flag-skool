'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { createEvent, deleteEvent } from '@/actions/events'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'

export type AdminEventRow = {
  id: string
  title: string
  location: string | null
  startsAtISO: string
  whenLabel: string
}

export function EventManager({ events }: { events: AdminEventRow[] }) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [location, setLocation] = useState('')
  const [startsAt, setStartsAt] = useState('')
  const [endsAt, setEndsAt] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  function submit() {
    setError(null)
    startTransition(async () => {
      const result = await createEvent({
        title,
        description: description || null,
        location: location || null,
        // datetime-local yields "YYYY-MM-DDTHH:mm"; append Z to treat as UTC.
        startsAt: startsAt ? `${startsAt}:00Z` : '',
        endsAt: endsAt ? `${endsAt}:00Z` : null,
      })
      if (result.success) {
        setTitle('')
        setDescription('')
        setLocation('')
        setStartsAt('')
        setEndsAt('')
        router.refresh()
      } else {
        setError(result.error)
      }
    })
  }

  function remove(id: string) {
    startTransition(async () => {
      await deleteEvent(id)
      router.refresh()
    })
  }

  return (
    <div className="space-y-8">
      <section className="rounded-card border border-border bg-surface p-5">
        <h2 className="mb-4 text-base font-semibold text-fg">Create event</h2>
        <div className="space-y-4">
          <Input label="Title" value={title} onChange={(e) => setTitle(e.target.value)} required />
          <Textarea label="Description" value={description} onChange={(e) => setDescription(e.target.value)} />
          <Input label="Location (link or place)" value={location} onChange={(e) => setLocation(e.target.value)} />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-fg-muted" htmlFor="starts">Starts (UTC)</label>
              <input
                id="starts"
                type="datetime-local"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
                className="h-11 rounded-xl border border-border bg-surface-2 px-4 text-sm text-fg focus:border-accent focus:outline-none"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-fg-muted" htmlFor="ends">Ends (optional)</label>
              <input
                id="ends"
                type="datetime-local"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
                className="h-11 rounded-xl border border-border bg-surface-2 px-4 text-sm text-fg focus:border-accent focus:outline-none"
              />
            </div>
          </div>
          {error && <p className="text-sm text-danger">{error}</p>}
          <Button onClick={submit} isLoading={isPending} disabled={!title || !startsAt}>
            Create event
          </Button>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-base font-semibold text-fg">Upcoming & past events</h2>
        {events.length === 0 ? (
          <p className="text-sm text-fg-subtle">No events yet.</p>
        ) : (
          <ul className="divide-y divide-border rounded-card border border-border bg-surface">
            {events.map((ev) => (
              <li key={ev.id} className="flex items-center justify-between gap-3 p-4">
                <div>
                  <p className="font-medium text-fg">{ev.title}</p>
                  <p className="text-xs text-fg-subtle">
                    {ev.whenLabel}
                    {ev.location ? ` · ${ev.location}` : ''}
                  </p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => remove(ev.id)} className="text-danger hover:bg-danger/10">
                  Delete
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
