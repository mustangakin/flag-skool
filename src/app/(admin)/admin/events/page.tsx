import type { Metadata } from 'next'
import { getCommunity, getViewerProfile } from '@/lib/community'
import { prisma } from '@/lib/prisma'
import { EventManager, type AdminEventRow } from '@/components/admin/event-manager'
import { formatEventWhen } from '@/lib/dates'

export const metadata: Metadata = { title: 'Events — Admin' }

export default async function AdminEventsPage() {
  const community = await getCommunity()
  const viewer = await getViewerProfile()
  if (!community || !viewer) return null

  const events = await prisma.event.findMany({
    where: { community_id: community.id },
    orderBy: { starts_at: 'desc' },
  })

  const rows: AdminEventRow[] = events.map((e) => ({
    id: e.id,
    title: e.title,
    location: e.location,
    startsAtISO: e.starts_at.toISOString(),
    whenLabel: formatEventWhen(e.starts_at, viewer.timezone),
  }))

  return (
    <div>
      <header className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-fg">Events</h1>
        <p className="mt-1 text-sm text-fg-muted">Schedule live sessions and community events.</p>
      </header>
      <EventManager events={rows} />
    </div>
  )
}
