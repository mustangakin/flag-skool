'use client'

import { useCallback, useRef, useState, useTransition } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { deleteEvent, type EventView } from '@/actions/events'
import { Modal } from '@/components/ui/modal'
import { useOnClickOutside } from '@/hooks/use-on-click-outside'
import {
  buildIcs,
  classifyLocation,
  googleCalendarUrl,
  outlookCalendarUrl,
  timeZoneCity,
  type CalendarEventInput,
} from '@/lib/event-details'
import { EventFormModal } from './event-form-modal'
import { LocationIcon } from './location-icon'

type EventDialogProps = {
  event: EventView
  timeZone: string
  /** Where closing the popup goes (the calendar without ?event=). */
  closeHref: string
  /** Absolute link to this event, put into calendar invites. */
  shareUrl: string
  isAdmin: boolean
}

/** Skool-style event popup: cover, title, time, location, description, Add to calendar. */
export function EventDialog({ event, timeZone, closeHref, shareUrl, isAdmin }: EventDialogProps) {
  const router = useRouter()
  const [isEditing, setIsEditing] = useState(false)
  const [isDeleting, startDelete] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const close = useCallback(() => router.push(closeHref, { scroll: false }), [router, closeHref])

  const location = classifyLocation(event.location)
  const invite: CalendarEventInput = {
    id: event.id,
    title: event.title,
    description: event.description,
    location: event.location,
    start: new Date(event.startsAtISO),
    end: event.endsAtISO ? new Date(event.endsAtISO) : null,
    url: shareUrl,
  }

  function remove() {
    if (!window.confirm(`Delete "${event.title}"? This can't be undone.`)) return
    setError(null)
    startDelete(async () => {
      const res = await deleteEvent(event.id)
      if (!res.success) {
        setError(res.error ?? 'Could not delete the event.')
        return
      }
      close()
      router.refresh()
    })
  }

  if (isEditing) {
    return <EventFormModal event={event} timeZone={timeZone} onClose={() => setIsEditing(false)} />
  }

  return (
    <Modal open onClose={close} labelledBy="event-dialog-title" className="max-w-[440px] overflow-hidden">
      {event.coverUrl && (
        <div className="relative aspect-[1460/752] w-full bg-surface-2">
          <Image src={event.coverUrl} alt="" fill sizes="440px" className="object-cover" loading="eager" />
        </div>
      )}

      <div className="p-6 sm:p-8">
        <div className="flex items-start justify-between gap-3">
          <h2 id="event-dialog-title" className="text-xl font-bold text-fg">
            {event.title}
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={close}
            className="-mr-2 -mt-1 grid size-8 shrink-0 place-items-center rounded-full text-fg-subtle hover:bg-surface-2 hover:text-fg"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="size-5">
              <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="mt-5 flex gap-3">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="mt-0.5 size-5 shrink-0 text-fg-muted" aria-hidden>
            <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
            <path d="M3.5 10h17M8 3v4M16 3v4" strokeLinecap="round" />
          </svg>
          <div className="text-[0.95rem]">
            <p className="text-fg">{event.rangeLabel}</p>
            <p className="text-fg-subtle">{timeZoneCity(timeZone)} time</p>
          </div>
        </div>

        {location && (
          <a
            href={location.href}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 flex items-center gap-3 text-[0.95rem] text-link hover:underline"
          >
            <LocationIcon kind={location.kind} className="size-5 shrink-0" />
            <span className="min-w-0 break-all">{location.label}</span>
          </a>
        )}

        {event.description && (
          <p className="mt-5 whitespace-pre-line text-[0.95rem] leading-relaxed text-fg">{event.description}</p>
        )}

        <AddToCalendar invite={invite} />

        {isAdmin && (
          <div className="mt-4 flex justify-center gap-2 border-t border-border pt-4">
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="rounded-lg px-4 py-2 text-sm font-semibold text-fg-muted hover:bg-surface-2 hover:text-fg"
            >
              Edit
            </button>
            <button
              type="button"
              onClick={remove}
              disabled={isDeleting}
              className="rounded-lg px-4 py-2 text-sm font-semibold text-danger hover:bg-danger/10 disabled:opacity-60"
            >
              {isDeleting ? 'Deleting…' : 'Delete'}
            </button>
          </div>
        )}
        {error && <p role="alert" className="mt-2 text-center text-sm text-danger">{error}</p>}
      </div>
    </Modal>
  )
}

function downloadIcs(invite: CalendarEventInput) {
  const blob = new Blob([buildIcs(invite)], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${invite.title.replace(/[^\w\- ]+/g, '').trim() || 'event'}.ics`
  a.click()
  URL.revokeObjectURL(url)
}

function AddToCalendar({ invite }: { invite: CalendarEventInput }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useOnClickOutside(ref, () => setOpen(false), open)

  const itemClass = 'flex w-full items-center px-4 py-3 text-left text-sm text-fg hover:bg-surface-2'

  return (
    <div ref={ref} className="relative mt-7">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex h-12 w-full items-center justify-center gap-2.5 rounded-lg bg-accent text-sm font-bold uppercase tracking-wide text-accent-fg transition-colors hover:bg-accent-hover"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="size-5" aria-hidden>
          <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
          <path d="M3.5 10h17M8 3v4M16 3v4M12 13v5M9.5 15.5h5" strokeLinecap="round" />
        </svg>
        Add to calendar
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} className={`size-4 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden>
          <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <div role="menu" className="absolute inset-x-0 bottom-full z-10 mb-2 overflow-hidden rounded-lg border border-border bg-surface shadow-pop">
          <a role="menuitem" href={googleCalendarUrl(invite)} target="_blank" rel="noopener noreferrer" className={itemClass} onClick={() => setOpen(false)}>
            Google Calendar
          </a>
          <button
            type="button"
            role="menuitem"
            className={itemClass}
            onClick={() => {
              downloadIcs(invite)
              setOpen(false)
            }}
          >
            Apple Calendar
          </button>
          <a role="menuitem" href={outlookCalendarUrl(invite)} target="_blank" rel="noopener noreferrer" className={itemClass} onClick={() => setOpen(false)}>
            Outlook.com
          </a>
          <button
            type="button"
            role="menuitem"
            className={itemClass}
            onClick={() => {
              downloadIcs(invite)
              setOpen(false)
            }}
          >
            Other (.ics file)
          </button>
        </div>
      )}
    </div>
  )
}
