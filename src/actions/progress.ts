'use server'

import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { progressSchema } from '@/lib/validations/progress'
import { computeLevel } from '@/lib/gamification'
import { getCourseLockForViewer } from '@/lib/classroom'
import { getCommunityAdminRole } from '@/lib/community'
import { hasRole } from '@/lib/community-roles'

type ProgressResult = { success: true } | { error: string }

export async function saveProgress(
  lessonId: string,
  progressSeconds: number,
  completed: boolean,
): Promise<ProgressResult> {
  try {
    const parsed = progressSchema.safeParse({ lessonId, progressSeconds, completed })
    if (!parsed.success) return { error: 'Invalid progress data.' }

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: 'Not authenticated.' }

    // Access gate (membership model): the user must be an active member of the
    // course's community AND meet the course's level requirement. Without this,
    // any authenticated user could POST progress for content they can't access.
    const lesson = await prisma.lesson.findUnique({
      where: { id: lessonId },
      select: {
        published: true,
        module: {
          select: {
            course: {
              select: {
                id: true,
                community_id: true,
                access_type: true,
                unlock_level: true,
                unlock_after_days: true,
                community: { select: { id: true, owner_id: true } },
              },
            },
          },
        },
      },
    })
    if (!lesson) return { error: 'Lesson not found.' }

    const course = lesson.module.course
    const { community_id, community } = course
    if (!community_id || !community) return { error: 'Course is not part of a community.' }

    const [membership, profile] = await Promise.all([
      prisma.membership.findUnique({
        where: { community_id_user_id: { community_id, user_id: user.id } },
        select: { status: true },
      }),
      prisma.profile.findUnique({ where: { id: user.id }, select: { points: true } }),
    ])

    if (membership?.status !== 'active') return { error: 'Not a member.' }

    const isAdmin = hasRole(await getCommunityAdminRole(community, user.id), 'admin')
    const lock = await getCourseLockForViewer(
      course,
      community_id,
      user.id,
      computeLevel(profile?.points ?? 0),
      isAdmin,
    )
    if (lock.locked) return { error: lock.reason ?? 'This course is locked.' }
    if (!lesson.published && !isAdmin) return { error: 'Lesson not found.' }

    await prisma.lessonProgress.upsert({
      where: { user_id_lesson_id: { user_id: user.id, lesson_id: lessonId } },
      update: { progress_seconds: progressSeconds, completed },
      create: { user_id: user.id, lesson_id: lessonId, progress_seconds: progressSeconds, completed },
    })

    return { success: true }
  } catch (err) {
    console.error('[saveProgress]', err)
    return { error: 'Failed to save progress.' }
  }
}
