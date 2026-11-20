import 'server-only'

import { prisma } from '@/lib/prisma'
import type { ClassroomNotificationKind } from '@/lib/notification-text'

/** Rows per createMany — keeps a fan-out to a large community within query limits. */
const FANOUT_CHUNK = 1000

/**
 * Tell every active member of a community about a classroom change (new course
 * published, lesson added). The actor is skipped. Collapses repeats: a member
 * keeps at most one UNREAD notification per (kind, course), so an admin adding
 * ten lessons in a row produces one bell item, not ten.
 *
 * Never throws — a notification failure must not fail the publish that caused it.
 */
export async function notifyClassroomUpdate(input: {
  communityId: string
  actorId: string
  courseId: string
  kind: ClassroomNotificationKind
}): Promise<void> {
  const { communityId, actorId, courseId, kind } = input
  try {
    const members = await prisma.membership.findMany({
      where: { community_id: communityId, status: 'active', user_id: { not: actorId } },
      select: { user_id: true },
    })

    for (let i = 0; i < members.length; i += FANOUT_CHUNK) {
      const userIds = members.slice(i, i + FANOUT_CHUNK).map((m) => m.user_id)
      await prisma.$transaction([
        prisma.notification.deleteMany({
          where: { user_id: { in: userIds }, kind, course_id: courseId, read_at: null },
        }),
        prisma.notification.createMany({
          data: userIds.map((user_id) => ({
            user_id,
            actor_id: actorId,
            kind,
            community_id: communityId,
            course_id: courseId,
          })),
        }),
      ])
    }
  } catch (err) {
    console.error('[notifyClassroomUpdate] failed', err instanceof Error ? err.message : err)
  }
}

export { notificationHref, notificationText } from '@/lib/notification-text'
