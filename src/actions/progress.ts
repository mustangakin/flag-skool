'use server'

import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { progressSchema } from '@/lib/validations/progress'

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

    // Verify the user is enrolled in the course that owns this lesson.
    // Without this check any authenticated user could POST progress for lessons
    // they never paid for, corrupting completion analytics and bypassing the
    // enrollment gate.
    const lesson = await prisma.lesson.findUnique({
      where: { id: lessonId },
      select: { module: { select: { course_id: true } } },
    })
    if (!lesson) return { error: 'Lesson not found.' }

    const enrollment = await prisma.enrollment.findFirst({
      where: { user_id: user.id, course_id: lesson.module.course_id, status: 'active' },
    })
    if (!enrollment) return { error: 'Not enrolled.' }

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
