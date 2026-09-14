import type { Metadata } from 'next'
import Link from 'next/link'
import { getViewerProfile, getCommunityBySlug, getCommunityAdminRole } from '@/lib/community'
import { getEventsForMonth, type EventView } from '@/actions/events'
import { EventCreateButton } from '@/components/calendar/event-create-button'
import { Card } from '@/components/ui/card'
import {
  MONTH_NAMES,
  WEEKDAY_LABELS,
  dayKeyInTz,
  monthGrid,
} from '@/lib/dates'

export const metadata: Metadata = { title: 'Calendar — Flag Skool' }

type PageProps = {
  params: Promise<{ communitySlug: string }>
  searchParams: Promise<{ y?: string; m?: string }>
}

export default async function CalendarPage({ params, searchParams }: PageProps) {
  const { communitySlug } = await params
  const viewer = await getViewerProfile()
  const community = await getCommunityBySlug(communitySlug)
  if (!viewer || !community) return null
  const tz = viewer.timezone
  const isAdmin = (await getCommunityAdminRole(community, viewer.id)) !== null

  const { y, m } = await searchParams
  const todayKey = dayKeyInTz(new Date(), tz)
  const [ty, tm] = todayKey.split('-').map(Number)
  const year = y ? Number(y) : ty
  const month = m ? Number(m) : tm - 1 // m is 0-indexed in the URL

  const [cells, events] = await Promise.all([
    Promise.resolve(monthGrid(year, month)),
    getEventsForMonth(year, month, tz, community.id),
  ])

  const byDay = new Map<string, EventView[]>()
  for (const ev of events) {
    const list = byDay.get(ev.dayKey) ?? []
    list.push(ev)
    byDay.set(ev.dayKey, list)
  }

  const prev = month === 0 ? { y: year - 1, m: 11 } : { y: year, m: month - 1 }
  const next = month === 11 ? { y: year + 1, m: 0 } : { y: year, m: month + 1 }

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <Link
          href={`/${communitySlug}/calendar`}
          className="rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-fg-muted hover:text-fg"
        >
          Today
        </Link>
        <div className="text-center">
          <p className="font-semibold text-fg">
            {MONTH_NAMES[month]} {year}
          </p>
          <p className="text-xs text-fg-subtle">{tz.replace('_', ' ')} time</p>
        </div>
        <div className="flex items-center gap-1">
          <Link
            href={`/${communitySlug}/calendar?y=${prev.y}&m=${prev.m}`}
            aria-label="Previous month"
            className="grid size-8 place-items-center rounded-lg text-fg-muted hover:bg-surface-2 hover:text-fg"
          >
            ‹
          </Link>
          <Link
            href={`/${communitySlug}/calendar?y=${next.y}&m=${next.m}`}
            aria-label="Next month"
            className="grid size-8 place-items-center rounded-lg text-fg-muted hover:bg-surface-2 hover:text-fg"
          >
            ›
          </Link>
          {isAdmin && (
            <div className="ml-2">
              <EventCreateButton />
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-7 border-b border-border">
        {WEEKDAY_LABELS.map((label) => (
          <div key={label} className="px-2 py-2 text-center text-xs font-semibold text-fg-subtle">
            {label}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7">
        {cells.map((cell) => {
          const dayEvents = byDay.get(cell.key) ?? []
          const isToday = cell.key === todayKey
          return (
            <div
              key={cell.key}
              className={`min-h-24 border-b border-r border-border p-1.5 ${
                cell.inMonth ? '' : 'bg-surface-2/40'
              }`}
            >
              <div className="flex justify-end">
                <span
                  className={`grid size-6 place-items-center rounded-full text-xs ${
                    isToday
                      ? 'bg-accent font-bold text-accent-fg'
                      : cell.inMonth
                        ? 'text-fg-muted'
                        : 'text-fg-subtle'
                  }`}
                >
                  {cell.dayOfMonth}
                </span>
              </div>
              <div className="mt-1 space-y-1">
                {dayEvents.slice(0, 3).map((ev) => (
                  <div
                    key={ev.id}
                    title={`${ev.timeLabel} — ${ev.title}`}
                    className="truncate rounded bg-link/10 px-1.5 py-0.5 text-xs text-link"
                  >
                    {ev.timeLabel} {ev.title}
                  </div>
                ))}
                {dayEvents.length > 3 && (
                  <p className="px-1 text-xs text-fg-subtle">+{dayEvents.length - 3} more</p>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {events.length === 0 && isAdmin && (
        <div className="border-t border-border p-8 text-center">
          <p className="text-lg font-semibold text-fg">No events this month</p>
          <p className="mb-4 mt-1 text-sm text-fg-subtle">
            Host a call, workshop, or Q&amp;A to bring members together.
          </p>
          <EventCreateButton variant="cta" />
        </div>
      )}
    </Card>
  )
}
