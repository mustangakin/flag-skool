import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { getViewerProfile, getCommunityBySlug, getCommunityAdminRole } from '@/lib/community'
import { hasRole } from '@/lib/community-roles'
import { getEventById, getEventsForMonth, type EventView } from '@/actions/events'
import { EventCreateButton } from '@/components/calendar/event-create-button'
import { EventDialog } from '@/components/calendar/event-dialog'
import { LiveClock } from '@/components/calendar/live-clock'
import { LocationIcon } from '@/components/calendar/location-icon'
import { CalendarDays, ChevronLeft, ChevronRight, List } from 'lucide-react'
import { buttonClasses } from '@/components/ui/button-classes'
import { EmptyState } from '@/components/ui/empty-state'
import { PageHeader } from '@/components/ui/page-header'
import { appUrl } from '@/lib/app-url'
import { MONTH_NAMES, WEEKDAY_LABELS, dayKeyInTz, monthGrid } from '@/lib/dates'
import { classifyLocation, locationDisplayName } from '@/lib/event-details'

export const metadata: Metadata = { title: 'Calendar' }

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
  const isAdmin = hasRole(await getCommunityAdminRole(community, viewer.id), 'admin')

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
    <div className="space-y-5">
      <PageHeader
        title="Calendar"
        description={<>Times shown in your time zone · <LiveClock timeZone={tz} /></>}
        actions={isAdmin ? <EventCreateButton timeZone={tz} /> : undefined}
      />

      <section aria-label={`${MONTH_NAMES[month]} ${year}`} className="overflow-hidden rounded-card border border-border bg-surface">
        <header className="flex items-center gap-1.5 border-b border-border px-2 py-2.5 sm:gap-2 sm:px-4">
          <div className="flex items-center sm:gap-1">
            <MonthArrow href={calendarHref(communitySlug, { ...prev, view })} label="Previous month" dir="prev" />
            <MonthArrow href={calendarHref(communitySlug, { ...next, view })} label="Next month" dir="next" />
          </div>
          <h2 className="min-w-0 flex-1 truncate font-display text-title-sm text-fg">
            <span className="sm:hidden">{SHORT_MONTHS[month]}</span>
            <span className="hidden sm:inline">{MONTH_NAMES[month]}</span> <span className="tabular-nums">{year}</span>
          </h2>
          <Link href={calendarHref(communitySlug, { view })} className={`${buttonClasses({ variant: 'ghost', size: 'sm' })} px-2.5`}>
            Today
          </Link>
          <ViewToggle
            listHref={calendarHref(communitySlug, { y: year, m: month, view: 'list' })}
            gridHref={calendarHref(communitySlug, { y: year, m: month, view: 'grid' })}
            view={view}
          />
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
          <EmptyState
            className="border-t border-border"
            icon={CalendarDays}
            title={`Nothing planned for ${MONTH_NAMES[month]}`}
            description="Bring members together for a Q&A, a co-working session or a coffee hour, on Zoom, Meet or in person."
            action={<EventCreateButton variant="cta" timeZone={tz} />}
          />
        )}
      </section>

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
    </div>
  )
}

function MonthArrow({ href, label, dir }: { href: string; label: string; dir: 'prev' | 'next' }) {
  return (
    <Link
      href={href}
      aria-label={label}
      scroll={false}
      className="grid size-8 place-items-center rounded-lg text-fg-muted sm:size-9 transition-colors hover:bg-surface-2 hover:text-fg"
    >
      {dir === 'prev' ? <ChevronLeft size={18} aria-hidden /> : <ChevronRight size={18} aria-hidden />}
    </Link>
  )
}

function ViewToggle({ listHref, gridHref, view }: { listHref: string; gridHref: string; view: View }) {
  const base = 'grid h-9 w-9 place-items-center sm:w-10 transition-colors duration-120'
  const on = 'bg-surface-2 text-fg'
  const off = 'text-fg-subtle hover:text-fg'
  return (
    <div className="flex shrink-0 overflow-hidden rounded-lg border border-border" role="group" aria-label="Calendar view">
      <Link href={listHref} scroll={false} aria-label="List view" aria-current={view === 'list' ? 'page' : undefined} className={`${base} ${view === 'list' ? on : off}`}>
        <List size={18} aria-hidden />
      </Link>
      <Link href={gridHref} scroll={false} aria-label="Month view" aria-current={view === 'grid' ? 'page' : undefined} className={`${base} ${view === 'grid' ? on : off}`}>
        <CalendarDays size={18} aria-hidden />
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
          <div key={label} className="py-2 text-center text-caption font-medium text-fg-subtle">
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
                className={`grid size-6 place-items-center rounded-full text-xs tabular-nums ${
                  isToday ? 'bg-accent font-semibold text-accent-fg' : cell.inMonth ? 'text-fg' : 'text-fg-subtle'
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
                    className={`block truncate rounded text-[10px] font-semibold leading-5 tracking-tight hover:bg-accent-soft sm:px-1 sm:text-xs sm:tracking-normal ${
                      isPastDay ? 'text-link/60' : 'text-link'
                    }`}
                  >
                    {ev.timeLabel}
                    <span className="hidden sm:inline"> - {ev.title}</span>
                  </Link>
                ))}
                {dayEvents.length > MAX_EVENTS_PER_CELL && (
                  <p className="px-0.5 text-[11px] tabular-nums text-fg-subtle">+{dayEvents.length - MAX_EVENTS_PER_CELL} more</p>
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
    return <EmptyState icon={CalendarDays} title={`No events in ${monthName}`} description="Events the admins schedule show up here." />
  }

  return (
    <ul className="divide-y divide-border">
      {events.map((ev) => {
        const location = classifyLocation(ev.location)
        return (
          <li key={ev.id}>
            <Link
              href={eventHref(ev.id)}
              scroll={false}
              className="flex gap-4 px-3 py-3 transition-colors hover:bg-surface-2 sm:px-4"
            >
              <div className="relative aspect-[1460/752] w-28 shrink-0 overflow-hidden rounded-lg bg-surface-2 sm:w-52">
                {ev.coverUrl ? (
                  <Image src={ev.coverUrl} alt="" fill sizes="(min-width: 640px) 208px, 112px" className="object-cover" />
                ) : (
                  <DateBlock dayKey={ev.dayKey} />
                )}
              </div>
              <div className="min-w-0 py-0.5">
                <p className="text-xs text-fg-muted sm:text-sm">
                  {ev.shortRangeLabel}
                  {ev.hasEnded && (
                    <span className="ml-2 inline-flex h-5 items-center rounded-md bg-surface-2 px-1.5 text-caption text-fg-muted">
                      Ended
                    </span>
                  )}
                </p>
                <p className="mt-1 truncate font-semibold text-fg sm:text-title-sm">{ev.title}</p>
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

const SHORT_MONTHS = MONTH_NAMES.map((name) => name.slice(0, 3))

/** Stand-in for a missing event cover: the date set large in the display face. */
function DateBlock({ dayKey }: { dayKey: string }) {
  const [, m, d] = dayKey.split('-').map(Number)
  return (
    <div className="flex h-full flex-col items-center justify-center bg-surface-2 text-fg" aria-hidden>
      <span className="eyebrow text-fg-muted">{SHORT_MONTHS[m - 1]}</span>
      <span className="stat text-title-lg leading-none">{d}</span>
    </div>
  )
}
