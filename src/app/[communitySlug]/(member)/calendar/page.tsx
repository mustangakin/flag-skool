import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { getViewerProfile, getCommunityBySlug, getCommunityAdminRole } from '@/lib/community'
import { getEventById, getEventsForMonth, type EventView } from '@/actions/events'
import { EventCreateButton } from '@/components/calendar/event-create-button'
import { EventDialog } from '@/components/calendar/event-dialog'
import { LiveClock } from '@/components/calendar/live-clock'
import { LocationIcon } from '@/components/calendar/location-icon'
import { Card } from '@/components/ui/card'
import { appUrl } from '@/lib/app-url'
import { MONTH_NAMES, WEEKDAY_LABELS, dayKeyInTz, monthGrid } from '@/lib/dates'
import { classifyLocation, locationDisplayName } from '@/lib/event-details'

export const metadata: Metadata = { title: 'Calendar — Flag Skool' }

type View = 'grid' | 'list'

type PageProps = {
  params: Promise<{ communitySlug: string }>
  searchParams: Promise<{ y?: string; m?: string; view?: string; event?: string }>
}

type HrefParts = { y?: number; m?: number; view: View; event?: string }

function calendarHref(slug: string, { y, m, view, event }: HrefParts): string {
  const qs = new URLSearchParams()
  if (y !== undefined && m !== undefined) {
    qs.set('y', String(y))
    qs.set('m', String(m))
  }
  if (view === 'list') qs.set('view', 'list')
  if (event) qs.set('event', event)
  const query = qs.toString()
  return `/${slug}/calendar${query ? `?${query}` : ''}`
}

function validMonth(y?: string, m?: string): { year: number; month: number } | null {
  const year = Number(y)
  const month = Number(m)
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 0 || month > 11) return null
  if (year < 2000 || year > 2100) return null
  return { year, month }
}

export default async function CalendarPage({ params, searchParams }: PageProps) {
  const { communitySlug } = await params
  const viewer = await getViewerProfile()
  const community = await getCommunityBySlug(communitySlug)
  if (!viewer || !community) return null
  const tz = viewer.timezone
  const isAdmin = (await getCommunityAdminRole(community, viewer.id)) !== null

  const sp = await searchParams
  const view: View = sp.view === 'list' ? 'list' : 'grid'
  const openEvent = sp.event ? await getEventById(sp.event, tz, community.id) : null

  // A shared ?event= link without a month opens on that event's month.
  const todayKey = dayKeyInTz(new Date(), tz)
  const anchorKey = openEvent?.dayKey ?? todayKey
  const [ay, am] = anchorKey.split('-').map(Number)
  const { year, month } = validMonth(sp.y, sp.m) ?? { year: ay, month: am - 1 } // m is 0-indexed in the URL

  const events = await getEventsForMonth(year, month, tz, community.id)
  const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}-`
  const monthEvents = events.filter((ev) => ev.dayKey.startsWith(monthPrefix))

  const prev = month === 0 ? { y: year - 1, m: 11 } : { y: year, m: month - 1 }
  const next = month === 11 ? { y: year + 1, m: 0 } : { y: year, m: month + 1 }
  const here = { y: year, m: month, view }
  const eventHref = (id: string) => calendarHref(communitySlug, { ...here, event: id })

  return (
    <>
      <Card className="overflow-hidden">
        <header className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-3 sm:grid sm:grid-cols-[1fr_auto_1fr] sm:px-4">
          {/* On phones the month switcher gets its own row above Today and the actions. */}
          <div className="flex-1 sm:flex-none">
            <Link
              href={calendarHref(communitySlug, { view })}
              className="inline-flex h-9 items-center rounded-full border border-border px-3.5 text-sm font-medium text-fg-muted hover:bg-surface-2 hover:text-fg"
            >
              Today
            </Link>
          </div>

          <div className="order-first flex w-full items-center justify-center gap-3 sm:order-none sm:w-auto">
            <MonthArrow href={calendarHref(communitySlug, { ...prev, view })} label="Previous month" dir="prev" />
            <div className="min-w-[7.5rem] text-center">
              <h1 className="text-[0.95rem] font-semibold text-fg sm:text-base">
                {MONTH_NAMES[month]} {year}
              </h1>
              <p className="text-xs text-fg-subtle">
                <LiveClock timeZone={tz} />
              </p>
            </div>
            <MonthArrow href={calendarHref(communitySlug, { ...next, view })} label="Next month" dir="next" />
          </div>

          <div className="flex flex-1 items-center justify-end gap-1 sm:flex-none">
            {isAdmin && <EventCreateButton timeZone={tz} />}
            <ViewToggle
              listHref={calendarHref(communitySlug, { y: year, m: month, view: 'list' })}
              gridHref={calendarHref(communitySlug, { y: year, m: month, view: 'grid' })}
              view={view}
            />
          </div>
        </header>

        {view === 'grid' ? (
          <MonthGrid
            year={year}
            month={month}
            todayKey={todayKey}
            events={events}
            eventHref={eventHref}
          />
        ) : (
          <EventList events={monthEvents} eventHref={eventHref} monthName={MONTH_NAMES[month]} />
        )}

        {monthEvents.length === 0 && isAdmin && (
          <div className="border-t border-border p-8 text-center">
            <p className="text-lg font-semibold text-fg">No events in {MONTH_NAMES[month]}</p>
            <p className="mb-4 mt-1 text-sm text-fg-subtle">
              Get members together on a Zoom or Meet call, or in person: a Q&amp;A, co-working session or coffee hour.
            </p>
            <EventCreateButton variant="cta" timeZone={tz} />
          </div>
        )}
      </Card>

      {openEvent && (
        <EventDialog
          key={openEvent.id}
          event={openEvent}
          timeZone={tz}
          isAdmin={isAdmin}
          closeHref={calendarHref(communitySlug, here)}
          shareUrl={`${appUrl()}/${communitySlug}/calendar?event=${openEvent.id}`}
        />
      )}
    </>
  )
}

function MonthArrow({ href, label, dir }: { href: string; label: string; dir: 'prev' | 'next' }) {
  return (
    <Link
      href={href}
      aria-label={label}
      scroll={false}
      className="grid size-8 place-items-center rounded-full text-fg-muted hover:bg-surface-2 hover:text-fg"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="size-4" aria-hidden>
        <path d={dir === 'prev' ? 'm15 18-6-6 6-6' : 'm9 18 6-6-6-6'} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </Link>
  )
}

function ViewToggle({ listHref, gridHref, view }: { listHref: string; gridHref: string; view: View }) {
  const base = 'grid h-9 w-10 place-items-center transition-colors'
  const on = 'bg-surface-3 text-fg'
  const off = 'text-fg-subtle hover:text-fg'
  return (
    <div className="flex overflow-hidden rounded-lg border border-border" role="group" aria-label="Calendar view">
      <Link href={listHref} scroll={false} aria-label="List view" aria-current={view === 'list' ? 'page' : undefined} className={`${base} ${view === 'list' ? on : off}`}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="size-[18px]" aria-hidden>
          <path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" strokeLinecap="round" />
        </svg>
      </Link>
      <Link href={gridHref} scroll={false} aria-label="Month view" aria-current={view === 'grid' ? 'page' : undefined} className={`${base} ${view === 'grid' ? on : off}`}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="size-[18px]" aria-hidden>
          <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
          <path d="M3.5 10h17M8 3v4M16 3v4" strokeLinecap="round" />
        </svg>
      </Link>
    </div>
  )
}

type MonthGridProps = {
  year: number
  month: number
  todayKey: string
  events: EventView[]
  eventHref: (id: string) => string
}

const MAX_EVENTS_PER_CELL = 3

function MonthGrid({ year, month, todayKey, events, eventHref }: MonthGridProps) {
  const byDay = new Map<string, EventView[]>()
  for (const ev of events) byDay.set(ev.dayKey, [...(byDay.get(ev.dayKey) ?? []), ev])
  // Like Skool, drop the last week when it holds only next month's days.
  const allCells = monthGrid(year, month)
  const lastWeek = allCells.slice(-7)
  const cells = lastWeek.some((c) => c.inMonth) ? allCells : allCells.slice(0, -7)

  return (
    <>
      <div className="grid grid-cols-7 border-b border-border">
        {WEEKDAY_LABELS.map((label) => (
          <div key={label} className="py-2 text-center text-xs font-semibold text-fg-muted">
            {label}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7">
        {cells.map((cell) => {
          const dayEvents = byDay.get(cell.key) ?? []
          const isToday = cell.key === todayKey
          const isPastDay = cell.key < todayKey
          return (
            <div key={cell.key} className="min-h-20 min-w-0 border-b border-r border-border p-1 sm:min-h-28 sm:p-2 [&:nth-child(7n)]:border-r-0">
              <span
                className={`grid size-6 place-items-center rounded-full text-xs ${
                  isToday ? 'bg-danger font-semibold text-white' : cell.inMonth ? 'text-fg' : 'text-fg-subtle'
                }`}
              >
                {cell.dayOfMonth}
              </span>
              <div className="mt-1 space-y-0.5">
                {dayEvents.slice(0, MAX_EVENTS_PER_CELL).map((ev) => (
                  <Link
                    key={ev.id}
                    href={eventHref(ev.id)}
                    scroll={false}
                    title={`${ev.timeLabel} - ${ev.title}`}
                    className={`block truncate rounded text-[10px] font-semibold leading-5 tracking-tight hover:bg-link/10 sm:px-0.5 sm:text-xs sm:tracking-normal ${
                      isPastDay ? 'text-link/60' : 'text-link'
                    }`}
                  >
                    {ev.timeLabel}
                    <span className="hidden sm:inline"> - {ev.title}</span>
                  </Link>
                ))}
                {dayEvents.length > MAX_EVENTS_PER_CELL && (
                  <p className="px-0.5 text-[11px] text-fg-subtle">+{dayEvents.length - MAX_EVENTS_PER_CELL} more</p>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </>
  )
}

function EventList({ events, eventHref, monthName }: { events: EventView[]; eventHref: (id: string) => string; monthName: string }) {
  if (events.length === 0) {
    return <p className="px-4 py-12 text-center text-sm text-fg-subtle">No events in {monthName}.</p>
  }

  return (
    <ul className="space-y-3 p-3 sm:p-4">
      {events.map((ev) => {
        const location = classifyLocation(ev.location)
        return (
          <li key={ev.id}>
            <Link
              href={eventHref(ev.id)}
              scroll={false}
              className="flex gap-4 rounded-card border border-border p-3 transition-colors hover:border-border-strong hover:bg-surface-2/60"
            >
              <div className="relative aspect-[1460/752] w-28 shrink-0 overflow-hidden rounded-lg bg-surface-2 sm:w-52">
                {ev.coverUrl ? (
                  <Image src={ev.coverUrl} alt="" fill sizes="(min-width: 640px) 208px, 112px" className="object-cover" />
                ) : (
                  <div className="grid h-full place-items-center bg-gradient-to-br from-accent/30 to-surface-2">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} className="size-7 text-fg-subtle" aria-hidden>
                      <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
                      <path d="M3.5 10h17M8 3v4M16 3v4" strokeLinecap="round" />
                    </svg>
                  </div>
                )}
              </div>
              <div className="min-w-0 py-0.5">
                <p className="text-xs text-fg-muted sm:text-sm">
                  {ev.shortRangeLabel}
                  {ev.hasEnded && <span className="ml-2 rounded bg-surface-3 px-1.5 py-0.5 text-[11px] text-fg-subtle">Ended</span>}
                </p>
                <p className="mt-1 truncate font-bold text-fg sm:text-lg">{ev.title}</p>
                {location && (
                  <p className="mt-1.5 flex items-center gap-2 text-xs text-fg-muted sm:text-sm">
                    <LocationIcon kind={location.kind} className="size-4 shrink-0" />
                    <span className="truncate">{locationDisplayName(location)}</span>
                  </p>
                )}
              </div>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
