'use server'

import { requestIndex } from '@/server/agent/jobs'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { canManageCourse } from '@/lib/course-permissions'
import { moduleSchema } from '@/lib/validations/course'

type ActionState = { error?: Record<string, string[]> } | null

async function getAuthenticatedUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthenticated')
  return user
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
  // The folder's lessons are gone; drop them from Co-Host's index.
  await requestIndex({ kind: 'course', refId: mod.course_id, communityId: mod.course.community_id ?? undefined })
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
