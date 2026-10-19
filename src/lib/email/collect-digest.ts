import 'server-only'

import { prisma } from '@/lib/prisma'
import { notificationHref, notificationText } from '@/lib/notification-text'
import type { DigestItem } from '@/lib/email/digest'

/**
 * Unread notifications for one member inside the digest window, shaped for the
 * email. Only unread items: anything already seen in the bell isn't news.
 */
export async function collectDigestItems(userId: string, since: Date, appUrl: string): Promise<DigestItem[]> {
  const rows = await prisma.notification.findMany({
    where: { user_id: userId, read_at: null, created_at: { gt: since } },
    orderBy: { created_at: 'desc' },
    take: 100,
    select: {
      kind: true,
      post_id: true,
      course_id: true,
      comment_id: true,
      actor_kind: true,
      community_id: true,
      actor: { select: { full_name: true } },
    },
  })
  if (rows.length === 0) return []

  const communityIds = Array.from(new Set(rows.map((r) => r.community_id).filter((id): id is string => !!id)))
  const courseIds = Array.from(new Set(rows.map((r) => r.course_id).filter((id): id is string => !!id)))
  const [communities, courses] = await Promise.all([
    prisma.community.findMany({
      where: { id: { in: communityIds }, status: { not: 'removed' } },
      select: { id: true, slug: true, name: true, agent: { select: { display_name: true } } },
    }),
    courseIds.length
      ? prisma.course.findMany({ where: { id: { in: courseIds } }, select: { id: true, slug: true, title: true } })
      : Promise.resolve([]),
  ])
  const communityById = new Map(communities.map((c) => [c.id, c]))
  const courseById = new Map(courses.map((c) => [c.id, c]))

  const items: DigestItem[] = []
  for (const r of rows) {
    // Legacy rows have no community; rows from removed communities are dropped.
    const community = r.community_id ? communityById.get(r.community_id) : undefined
    if (!community) continue
    const course = r.course_id ? courseById.get(r.course_id) : undefined
    const href = notificationHref({ communitySlug: community.slug, postId: r.post_id, courseSlug: course?.slug ?? null })
    items.push({
      communityName: community.name,
      actorName: r.actor_kind === 'agent' ? (community.agent?.display_name ?? 'Co-Host') : (r.actor?.full_name ?? 'Someone'),
      text: notificationText(r.kind, course?.title ?? { onComment: r.comment_id !== null }),
      url: href ? `${appUrl}${href}` : null,
    })
  }
  return items
}
