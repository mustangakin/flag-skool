'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { moduleSchema } from '@/lib/validations/course'

type ActionState = { error?: Record<string, string[]> } | null

async function getAuthenticatedUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthenticated')
  return user
}

async function assertCourseOwner(courseId: string, userId: string) {
  const course = await prisma.course.findUnique({ where: { id: courseId } })
  if (!course || course.creator_id !== userId) throw new Error('Access denied')
  return course
}

export async function createModule(courseId: string, title: string): Promise<ActionState> {
  const user = await getAuthenticatedUser()
  await assertCourseOwner(courseId, user.id)

  const parsed = moduleSchema.safeParse({ title })
  if (!parsed.success) {
    return { error: parsed.error.flatten().fieldErrors as Record<string, string[]> }
  }

  const maxOrder = await prisma.module.aggregate({
    where: { course_id: courseId },
    _max: { sort_order: true },
  })

  await prisma.module.create({
    data: {
      course_id: courseId,
      title: parsed.data.title,
      sort_order: (maxOrder._max.sort_order ?? -1) + 1,
    },
  })

  revalidatePath('/[communitySlug]/classroom/[courseSlug]/edit', 'page')
  return null
}

export async function updateModule(id: string, title: string): Promise<ActionState> {
  const user = await getAuthenticatedUser()

  const mod = await prisma.module.findUnique({ where: { id }, include: { course: true } })
  if (!mod || mod.course.creator_id !== user.id) {
    return { error: { form: ['Module not found or access denied.'] } }
  }

  const parsed = moduleSchema.safeParse({ title })
  if (!parsed.success) {
    return { error: parsed.error.flatten().fieldErrors as Record<string, string[]> }
  }

  await prisma.module.update({ where: { id }, data: { title: parsed.data.title } })
  revalidatePath('/[communitySlug]/classroom/[courseSlug]/edit', 'page')
  return null
}

export async function deleteModule(id: string): Promise<ActionState> {
  const user = await getAuthenticatedUser()

  const mod = await prisma.module.findUnique({ where: { id }, include: { course: true } })
  if (!mod || mod.course.creator_id !== user.id) {
    return { error: { form: ['Module not found or access denied.'] } }
  }

  await prisma.module.delete({ where: { id } })
  revalidatePath('/[communitySlug]/classroom/[courseSlug]/edit', 'page')
  return null
}

export async function reorderModules(
  courseId: string,
  orderedIds: string[],
): Promise<void> {
  const user = await getAuthenticatedUser()
  await assertCourseOwner(courseId, user.id)

  await prisma.$transaction(
    orderedIds.map((id, index) =>
      prisma.module.update({ where: { id }, data: { sort_order: index } }),
    ),
  )

  revalidatePath('/[communitySlug]/classroom/[courseSlug]/edit', 'page')
}
