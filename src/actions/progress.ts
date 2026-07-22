'use server'

import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { progressSchema } from '@/lib/validations/progress'
import { computeLevel, canAccessCourse } from '@/lib/gamification'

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
        module: {
          select: { course: { select: { community_id: true, unlock_level: true } } },
        },
      },
    })
    if (!lesson) return { error: 'Lesson not found.' }

    const { community_id, unlock_level } = lesson.module.course
    if (!community_id) return { error: 'Course is not part of a community.' }

    const [membership, profile] = await Promise.all([
      prisma.membership.findUnique({
        where: { community_id_user_id: { community_id, user_id: user.id } },
        select: { status: true },
      }),
      prisma.profile.findUnique({ where: { id: user.id }, select: { points: true } }),
    ])

    if (membership?.status !== 'active') return { error: 'Not a member.' }
    if (!canAccessCourse(computeLevel(profile?.points ?? 0), unlock_level)) {
      return { error: 'Locked — level up to access this course.' }
    }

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
