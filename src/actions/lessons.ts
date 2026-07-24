'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { prisma } from '@/lib/prisma'
import { lessonSchema } from '@/lib/validations/course'

type ActionState = { error?: Record<string, string[]> } | null

async function getAuthenticatedUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthenticated')
  return user
}

async function getModuleWithOwner(moduleId: string) {
  return prisma.module.findUnique({
    where: { id: moduleId },
    include: { course: true },
  })
}

export async function createLesson(
  moduleId: string,
  data: { title: string; description?: string; is_preview?: boolean },
): Promise<ActionState> {
  const user = await getAuthenticatedUser()

  const mod = await getModuleWithOwner(moduleId)
  if (!mod || mod.course.creator_id !== user.id) {
    return { error: { form: ['Module not found or access denied.'] } }
  }

  const parsed = lessonSchema.safeParse(data)
  if (!parsed.success) {
    return { error: parsed.error.flatten().fieldErrors as Record<string, string[]> }
  }

  const maxOrder = await prisma.lesson.aggregate({
    where: { module_id: moduleId },
    _max: { sort_order: true },
  })

  await prisma.lesson.create({
    data: {
      module_id: moduleId,
      title: parsed.data.title,
      description: parsed.data.description ?? null,
      is_preview: parsed.data.is_preview ?? false,
      sort_order: (maxOrder._max.sort_order ?? -1) + 1,
    },
  })

  revalidatePath('/[communitySlug]/classroom/[courseSlug]/edit', 'page')
  return null
}

export async function updateLesson(
  id: string,
  data: { title?: string; description?: string; is_preview?: boolean },
): Promise<ActionState> {
  const user = await getAuthenticatedUser()

  const lesson = await prisma.lesson.findUnique({
    where: { id },
    include: { module: { include: { course: true } } },
  })
  if (!lesson || lesson.module.course.creator_id !== user.id) {
    return { error: { form: ['Lesson not found or access denied.'] } }
  }

  const parsed = lessonSchema.partial().safeParse(data)
  if (!parsed.success) {
    return { error: parsed.error.flatten().fieldErrors as Record<string, string[]> }
  }

  await prisma.lesson.update({ where: { id }, data: parsed.data })
  revalidatePath('/[communitySlug]/classroom/[courseSlug]/edit', 'page')
  return null
}

export async function deleteLesson(id: string): Promise<ActionState> {
  const user = await getAuthenticatedUser()

  const lesson = await prisma.lesson.findUnique({
    where: { id },
    include: { module: { include: { course: true } } },
  })
  if (!lesson || lesson.module.course.creator_id !== user.id) {
    return { error: { form: ['Lesson not found or access denied.'] } }
  }

  await prisma.lesson.delete({ where: { id } })
  revalidatePath('/[communitySlug]/classroom/[courseSlug]/edit', 'page')
  return null
}

export async function reorderLessons(
  moduleId: string,
  orderedIds: string[],
): Promise<void> {
  const user = await getAuthenticatedUser()

  const mod = await getModuleWithOwner(moduleId)
  if (!mod || mod.course.creator_id !== user.id) return

  await prisma.$transaction(
    orderedIds.map((id, index) =>
      prisma.lesson.update({ where: { id }, data: { sort_order: index } }),
    ),
  )

  revalidatePath('/[communitySlug]/classroom/[courseSlug]/edit', 'page')
}

export async function getSignedVideoUploadUrl(
  lessonId: string,
): Promise<{ signedUrl: string; path: string } | { error: string }> {
  const user = await getAuthenticatedUser()

  const lesson = await prisma.lesson.findUnique({
    where: { id: lessonId },
    include: { module: { include: { course: true } } },
  })
  if (!lesson || lesson.module.course.creator_id !== user.id) {
    return { error: 'Access denied' }
  }

  const path = `${user.id}/${lessonId}-${Date.now()}.mp4`
  const adminClient = createAdminClient()

  const { data, error } = await adminClient.storage
    .from('videos')
    .createSignedUploadUrl(path)

  if (error || !data) {
    return { error: error?.message ?? 'Failed to create upload URL' }
  }

  return { signedUrl: data.signedUrl, path }
}

export async function saveVideoPath(lessonId: string, path: string): Promise<ActionState> {
  const user = await getAuthenticatedUser()

  const lesson = await prisma.lesson.findUnique({
    where: { id: lessonId },
    include: { module: { include: { course: true } } },
  })
  if (!lesson || lesson.module.course.creator_id !== user.id) {
    return { error: { form: ['Access denied'] } }
  }

  await prisma.lesson.update({
    where: { id: lessonId },
    data: { video_storage_path: path },
  })

  revalidatePath('/[communitySlug]/classroom/[courseSlug]/edit', 'page')
  return null
}
