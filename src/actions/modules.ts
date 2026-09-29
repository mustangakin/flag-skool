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

async function canManageCourse(courseId: string, userId: string): Promise<boolean> {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: { creator_id: true, community_id: true },
  })
  if (!course) return false
  if (course.creator_id === userId) return true
  if (!course.community_id) return false

  const admin = await prisma.communityAdmin.findUnique({
    where: { community_id_user_id: { community_id: course.community_id, user_id: userId } },
  })
  if (admin) return true

  const community = await prisma.community.findUnique({
    where: { id: course.community_id },
    select: { owner_id: true },
  })
  return community?.owner_id === userId
}

export async function createModule(courseId: string, title: string): Promise<ActionState> {
  const user = await getAuthenticatedUser()
  const allowed = await canManageCourse(courseId, user.id)
  if (!allowed) {
    return { error: { form: ['Access denied.'] } }
  }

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

  revalidatePath('/[communitySlug]/classroom/[courseSlug]', 'page')
  revalidatePath('/[communitySlug]/classroom/[courseSlug]/edit', 'page')
  return null
}

export async function updateModule(id: string, title: string): Promise<ActionState> {
  const user = await getAuthenticatedUser()

  const mod = await prisma.module.findUnique({ where: { id }, include: { course: true } })
  if (!mod) {
    return { error: { form: ['Module not found.'] } }
  }
  const allowed = await canManageCourse(mod.course_id, user.id)
  if (!allowed) {
    return { error: { form: ['Access denied.'] } }
  }

  const parsed = moduleSchema.safeParse({ title })
  if (!parsed.success) {
    return { error: parsed.error.flatten().fieldErrors as Record<string, string[]> }
  }

  await prisma.module.update({ where: { id }, data: { title: parsed.data.title } })
  revalidatePath('/[communitySlug]/classroom/[courseSlug]', 'page')
  revalidatePath('/[communitySlug]/classroom/[courseSlug]/edit', 'page')
  return null
}

export async function deleteModule(id: string): Promise<ActionState> {
  const user = await getAuthenticatedUser()

  const mod = await prisma.module.findUnique({ where: { id }, include: { course: true } })
  if (!mod) {
    return { error: { form: ['Module not found.'] } }
  }
  const allowed = await canManageCourse(mod.course_id, user.id)
  if (!allowed) {
    return { error: { form: ['Access denied.'] } }
  }

  await prisma.module.delete({ where: { id } })
  revalidatePath('/[communitySlug]/classroom/[courseSlug]', 'page')
  revalidatePath('/[communitySlug]/classroom/[courseSlug]/edit', 'page')
  return null
}

export async function reorderModules(
  courseId: string,
  orderedIds: string[],
): Promise<void> {
  const user = await getAuthenticatedUser()
  const allowed = await canManageCourse(courseId, user.id)
  if (!allowed) return

  // Scope every update to this course so foreign module ids are ignored.
  await prisma.$transaction(
    orderedIds.map((id, index) =>
      prisma.module.updateMany({ where: { id, course_id: courseId }, data: { sort_order: index } }),
    ),
  )

  revalidatePath('/[communitySlug]/classroom/[courseSlug]', 'page')
  revalidatePath('/[communitySlug]/classroom/[courseSlug]/edit', 'page')
}
