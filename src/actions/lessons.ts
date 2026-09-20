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

/**
 * Formats the browser can actually play back. Playback is a plain <video> tag on
 * a signed URL — nothing transcodes — so anything outside this list would upload
 * fine and then refuse to play. MP4/H.264 is the safe choice everywhere.
 */
const PLAYABLE_VIDEO_EXTENSIONS = ['mp4', 'm4v', 'webm', 'mov'] as const
const DEFAULT_VIDEO_EXTENSION = 'mp4'

/** Normalises a filename to one of the playable extensions, or null if it isn't one. */
export function videoExtension(fileName: string): string | null {
  const ext = fileName.split('.').pop()?.toLowerCase() ?? ''
  if (!ext || ext === fileName.toLowerCase()) return DEFAULT_VIDEO_EXTENSION
  return (PLAYABLE_VIDEO_EXTENSIONS as readonly string[]).includes(ext) ? ext : null
}

export async function getSignedVideoUploadUrl(
  lessonId: string,
  fileName = '',
): Promise<{ signedUrl: string; path: string } | { error: string }> {
  const user = await getAuthenticatedUser()

  const lesson = await prisma.lesson.findUnique({
    where: { id: lessonId },
    include: { module: { include: { course: true } } },
  })
  if (!lesson || lesson.module.course.creator_id !== user.id) {
    return { error: 'Access denied' }
  }

  // Keep the real extension: storing a .mov as .mp4 mislabels the object for
  // anything that reads the key, and an unplayable container should be rejected
  // here rather than after a multi-gigabyte upload.
  const ext = fileName ? videoExtension(fileName) : DEFAULT_VIDEO_EXTENSION
  if (!ext) {
    return { error: 'Unsupported video format. Export as MP4 (H.264) — .mkv, .avi and .wmv will not play.' }
  }

  const path = `${user.id}/${lessonId}-${Date.now()}.${ext}`
  const adminClient = createAdminClient()

  const { data, error } = await adminClient.storage
    .from('videos')
    .createSignedUploadUrl(path)

  if (error || !data) {
    return { error: error?.message ?? 'Failed to create upload URL' }
  }

  return { signedUrl: data.signedUrl, path }
}

export async function saveVideoPath(
  lessonId: string,
  path: string,
  durationSeconds?: number,
): Promise<ActionState> {
  const user = await getAuthenticatedUser()

  const lesson = await prisma.lesson.findUnique({
    where: { id: lessonId },
    include: { module: { include: { course: true } } },
  })
  if (!lesson || lesson.module.course.creator_id !== user.id) {
    return { error: { form: ['Access denied'] } }
  }

  // The uploader reads the duration off the file client-side. Nothing else writes
  // it, so without this the lesson sidebar and the course curriculum total show
  // no length at all. Ignore a missing or non-finite value rather than storing 0.
  const duration =
    typeof durationSeconds === 'number' && Number.isFinite(durationSeconds) && durationSeconds > 0
      ? Math.round(durationSeconds)
      : null

  await prisma.lesson.update({
    where: { id: lessonId },
    data: {
      video_storage_path: path,
      ...(duration !== null ? { duration_seconds: duration } : {}),
    },
  })

  revalidatePath('/[communitySlug]/classroom/[courseSlug]/edit', 'page')
  return null
}
