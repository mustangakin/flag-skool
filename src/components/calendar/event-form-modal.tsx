'use client'

import { useMemo, useRef, useState, useTransition } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { createEvent, updateEvent, type EventView } from '@/actions/events'
import { uploadCommunityAsset } from '@/actions/admin/community-settings'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import { shrinkForUpload } from '@/lib/shrink-image'
import { EVENT_DESCRIPTION_MAX, EVENT_TITLE_MAX } from '@/lib/validations/event'
import {
  LOCATION_KINDS,
  classifyLocation,
  shortTime,
  utcToZonedParts,
  zonedTimeToUtc,
  type LocationKind,
} from '@/lib/event-details'
import { LocationIcon } from './location-icon'

type EventFormModalProps = {
  onClose: () => void
  /** The viewer's timezone; the form starts in it. */
  timeZone: string
  /** Pre-selected day (YYYY-MM-DD) for a new event. */
  defaultDay?: string
  /** Editing an existing event instead of creating one. */
  event?: EventView
  /** Called with the saved event id. */
  onSaved?: (eventId: string) => void
}

const DURATIONS = [15, 30, 45, 60, 90, 120, 150, 180, 240, 300, 360, 480]
const TIME_STEP_MINUTES = 15

function durationLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} min`
  const hours = minutes / 60
  return Number.isInteger(hours) ? `${hours} hour${hours > 1 ? 's' : ''}` : `${hours} hours`
}

/** "00:00", "00:15", … labelled "12am", "12:15am", … */
const TIME_OPTIONS: { value: string; label: string }[] = Array.from(
  { length: (24 * 60) / TIME_STEP_MINUTES },
  (_, i) => {
    const m = i * TIME_STEP_MINUTES
    const value = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
    return { value, label: shortTime(new Date(Date.UTC(2000, 0, 1, 0, m)), 'UTC') }
  },
)

/** "(GMT+01:00) Africa/Lagos" for every zone the browser knows. */
function timeZoneOptions(current: string): { value: string; label: string }[] {
  const zones = Intl.supportedValuesOf('timeZone')
  const all = zones.includes(current) ? zones : [current, ...zones]
  const now = new Date()
  return all.map((zone) => {
    const offset =
      new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'longOffset' })
        .formatToParts(now)
        .find((p) => p.type === 'timeZoneName')?.value ?? 'GMT'
    return { value: zone, label: `(${offset === 'GMT' ? 'GMT+00:00' : offset}) ${zone}` }
  })
}

function initialState(timeZone: string, defaultDay?: string, event?: EventView) {
  if (event) {
    const start = new Date(event.startsAtISO)
    const { day, time } = utcToZonedParts(start, timeZone)
    const minutes = event.endsAtISO ? Math.round((new Date(event.endsAtISO).getTime() - start.getTime()) / 60_000) : 60
    const loc = classifyLocation(event.location)
    return {
      day,
      time,
      duration: minutes > 0 ? minutes : 60,
      locationKind: loc?.kind ?? ('zoom' as LocationKind),
      location: event.location ?? '',
    }
  }
  // New events default to the next whole hour.
  const nextHour = new Date(Math.ceil(Date.now() / 3_600_000) * 3_600_000)
  const parts = utcToZonedParts(nextHour, timeZone)
  return {
    day: defaultDay ?? parts.day,
    time: parts.time,
    duration: 60,
    locationKind: 'zoom' as LocationKind,
    location: '',
  }
}

/** Client-side check that the location matches the chosen type. */
function locationError(kind: LocationKind, value: string): string | null {
  const v = value.trim()
  if (!v || kind === 'address') return null
  const loc = classifyLocation(v)
  if (!loc || loc.kind === 'address') return 'Paste a full link starting with https://'
  if (kind === 'zoom' && loc.kind !== 'zoom') return 'That is not a Zoom link.'
  if (kind === 'meet' && loc.kind !== 'meet') return 'That is not a Google Meet link.'
  return null
}

/** Skool-style "Add event" / "Edit event" form for admins. */
export function EventFormModal({ onClose, timeZone, defaultDay, event, onSaved }: EventFormModalProps) {
  const init = useMemo(() => initialState(timeZone, defaultDay, event), [timeZone, defaultDay, event])
  const [title, setTitle] = useState(event?.title ?? '')
  const titleTooLong = title.trim().length > EVENT_TITLE_MAX
  const [day, setDay] = useState(init.day)
  const [time, setTime] = useState(init.time)
  const [duration, setDuration] = useState(init.duration)
  const [zone, setZone] = useState(timeZone)
  const [locationKind, setLocationKind] = useState<LocationKind>(init.locationKind)
  const [location, setLocation] = useState(init.location)
  const [description, setDescription] = useState(event?.description?.slice(0, EVENT_DESCRIPTION_MAX) ?? '')
  const [coverUrl, setCoverUrl] = useState<string | null>(event?.coverUrl ?? null)
  const [isUploading, setIsUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const fileRef = useRef<HTMLInputElement>(null)
  const router = useRouter()

  const zones = useMemo(() => timeZoneOptions(timeZone), [timeZone])
  const durations = DURATIONS.includes(duration) ? DURATIONS : [...DURATIONS, duration].sort((a, b) => a - b)
  // An edited event may start at e.g. 7:10; keep that time selectable.
  const timeList = TIME_OPTIONS.some((t) => t.value === time) ? TIME_OPTIONS : [{ value: time, label: time }, ...TIME_OPTIONS]
  const kindMeta = LOCATION_KINDS.find((k) => k.kind === locationKind) ?? LOCATION_KINDS[0]

  async function handleCover(file: File | undefined) {
    if (!file) return
    setError(null)
    setIsUploading(true)
    try {
      const form = new FormData()
      form.append('file', await shrinkForUpload(file))
      form.append('kind', 'event')
      const res = await uploadCommunityAsset(form)
      if (res.success) setCoverUrl(res.url)
      else setError(res.error)
    } catch {
      setError('Upload failed. Check your connection and try again.')
    } finally {
      setIsUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  function submit() {
    setError(null)
    if (!title.trim()) return setError('Give the event a title.')
    // Older events could have longer titles; ask for a shorter one rather than cut it.
    if (titleTooLong) return setError(`Shorten the title to ${EVENT_TITLE_MAX} characters or fewer.`)
    if (!day || !time) return setError('Choose a date and time.')
    const locError = locationError(locationKind, location)
    if (locError) return setError(locError)

    const start = zonedTimeToUtc(day, time, zone)
    const end = new Date(start.getTime() + duration * 60_000)
    const input = {
      title: title.trim(),
      description: description.trim() || null,
      location: location.trim() || null,
      startsAt: start.toISOString(),
      endsAt: end.toISOString(),
      coverUrl,
    }

    startTransition(async () => {
      const res = event ? await updateEvent(event.id, input) : await createEvent(input)
      if (!res.success) {
        setError(res.error)
        return
      }
      onSaved?.(res.eventId)
      router.refresh()
      onClose()
    })
  }

  const fieldClass =
    'h-12 w-full rounded-lg border border-border-strong bg-surface px-3 text-sm text-fg focus:border-fg-muted focus:outline-none'
  const labelClass = 'mb-1 block text-xs font-medium text-fg-subtle'

  return (
    <Modal open onClose={onClose} title={event ? 'Edit event' : 'Add event'} className="max-w-3xl">
      <div className="p-5 sm:p-8">
        <h2 className="text-xl font-bold text-fg">{event ? 'Edit event' : 'Add event'}</h2>

        <div className="mt-5">
          <input
            autoFocus
            aria-label="Title"
            value={title}
            maxLength={EVENT_TITLE_MAX}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title"
            className={fieldClass}
          />
          <p className={`mt-1 text-right text-xs ${titleTooLong ? 'text-danger' : 'text-fg-subtle'}`}>
            {title.length} / {EVENT_TITLE_MAX}
          </p>
        </div>

        <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-[1fr_1fr_1fr_2fr]">
          <label>
            <span className={labelClass}>Date</span>
            <input type="date" value={day} onChange={(e) => setDay(e.target.value)} className={fieldClass} />
          </label>
          <label>
            <span className={labelClass}>Time</span>
            <select value={time} onChange={(e) => setTime(e.target.value)} className={fieldClass}>
              {timeList.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className={labelClass}>Duration</span>
            <select value={duration} onChange={(e) => setDuration(Number(e.target.value))} className={fieldClass}>
              {durations.map((d) => (
                <option key={d} value={d}>
                  {durationLabel(d)}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className={labelClass}>Timezone</span>
            <select value={zone} onChange={(e) => setZone(e.target.value)} className={fieldClass}>
              {zones.map((z) => (
                <option key={z.value} value={z.value}>
                  {z.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-[11rem_1fr]">
          <label>
            <span className={labelClass}>Location</span>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2">
                <LocationIcon kind={locationKind} className="size-5" />
              </span>
              <select
                value={locationKind}
                onChange={(e) => setLocationKind(e.target.value as LocationKind)}
                className={`${fieldClass} pl-10`}
              >
                {LOCATION_KINDS.map((k) => (
                  <option key={k.kind} value={k.kind}>
                    {k.label}
                  </option>
                ))}
              </select>
            </div>
          </label>
          <label>
            <span className={labelClass}>{locationKind === 'address' ? 'Address' : `${kindMeta.label} link`}</span>
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value.slice(0, 500))}
              placeholder={kindMeta.placeholder}
              className={fieldClass}
            />
          </label>
        </div>

        <div className="mt-5">
          <textarea
            aria-label="Description"
            value={description}
            maxLength={EVENT_DESCRIPTION_MAX}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            placeholder="Description"
            className="w-full resize-y rounded-lg border border-border-strong bg-surface px-3 py-3 text-sm text-fg focus:border-fg-muted focus:outline-none"
          />
          <p className="mt-1 text-right text-xs text-fg-subtle">
            {description.length} / {EVENT_DESCRIPTION_MAX}
          </p>
        </div>

        <div className="mt-3 sm:max-w-sm">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => handleCover(e.target.files?.[0])}
          />
          {coverUrl ? (
            <div className="relative aspect-[1460/752] overflow-hidden rounded-lg border border-border">
              <Image src={coverUrl} alt="Event cover" fill sizes="384px" className="object-cover" />
              <div className="absolute bottom-2 right-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="rounded-md bg-black/70 px-2.5 py-1 text-xs font-semibold text-white hover:bg-black/85"
                >
                  Change
                </button>
                <button
                  type="button"
                  onClick={() => setCoverUrl(null)}
                  className="rounded-md bg-black/70 px-2.5 py-1 text-xs font-semibold text-white hover:bg-black/85"
                >
                  Remove
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={isUploading}
              className="flex aspect-[1460/752] w-full flex-col items-center justify-center rounded-lg border border-dashed border-border-strong bg-surface-2 text-sm transition-colors hover:bg-surface-3 disabled:opacity-60"
            >
              <span className="font-medium text-link">{isUploading ? 'Uploading…' : 'Upload cover image'}</span>
              <span className="mt-1 text-xs text-fg-subtle">1460 x 752 px</span>
            </button>
          )}
        </div>

        {error && (
          <p role="alert" className="mt-4 text-sm text-danger">
            {error}
          </p>
        )}

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-5 py-2 text-sm font-semibold uppercase text-fg-muted hover:bg-surface-2"
          >
            Cancel
          </button>
          <Button onClick={submit} isLoading={isPending} disabled={isUploading} className="uppercase">
            {event ? 'Save' : 'Add'}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
