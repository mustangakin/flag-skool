'use server'

import { requestIndex } from '@/server/agent/jobs'
import { randomUUID } from 'crypto'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { prisma } from '@/lib/prisma'
import { canManageCourse } from '@/lib/course-permissions'
import {
  lessonSchema,
  lessonPageSchema,
  LESSON_RESOURCE_PATH,
  LESSON_VIDEO_PATH,
  LESSON_PAGE_LIMITS,
  DEFAULT_MODULE_TITLE,
  type LessonPageInput,
} from '@/lib/validations/course'
import { sanitizeLessonHtml } from '@/lib/lesson-html'
import { LESSON_IMAGE_BUCKET, LESSON_RESOURCE_BUCKET, MAX_RESOURCE_BYTES } from '@/lib/supabase/buckets'
import { videoExtension, DEFAULT_VIDEO_EXTENSION } from '@/lib/video'
import { optimizeImageUpload } from '@/lib/image-upload'
import { MAX_UPLOAD_BYTES } from '@/lib/shrink-image'
import { notifyClassroomUpdate } from '@/lib/notifications'

type ActionState = { error?: Record<string, string[]> } | null

async function getAuthenticatedUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthenticated')
  return user
}

async function getModuleWithCourse(moduleId: string) {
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

  const mod = await getModuleWithCourse(moduleId)
  if (!mod) return { error: { form: ['Module not found.'] } }

  const allowed = await canManageCourse(mod.course_id, user.id)
  if (!allowed) {
    return { error: { form: ['Access denied.'] } }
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

  await notifyLessonAdded(mod.course_id, user.id)

  revalidatePath('/[communitySlug]/classroom/[courseSlug]', 'page')
  revalidatePath('/[communitySlug]/classroom/[courseSlug]/edit', 'page')
  return null
}

/** Create a new lesson page directly from the Skool course player sidebar. */
export async function createLessonPage(
  courseId: string,
  moduleId?: string,
  data?: { title?: string },
): Promise<{ success: true; lessonId: string; courseSlug: string } | { success: false; error: string }> {
  const user = await getAuthenticatedUser()
  const allowed = await canManageCourse(courseId, user.id)
  if (!allowed) {
    return { success: false, error: 'Access denied.' }
  }

  const course = await prisma.course.findUnique({
    where: { id: courseId },
    include: { modules: { orderBy: { sort_order: 'asc' } } },
  })
  if (!course) return { success: false, error: 'Course not found.' }

  if (moduleId && !course.modules.some((m) => m.id === moduleId)) {
    return { success: false, error: 'Folder not found.' }
  }

  let targetModuleId = moduleId
  if (!targetModuleId) {
    if (course.modules.length > 0) {
      targetModuleId = course.modules[0].id
    } else {
      const newModule = await prisma.module.create({
        data: {
          course_id: courseId,
          title: DEFAULT_MODULE_TITLE,
          sort_order: 0,
        },
      })
      targetModuleId = newModule.id
    }
  }

  const maxOrder = await prisma.lesson.aggregate({
    where: { module_id: targetModuleId },
    _max: { sort_order: true },
  })

  const newLesson = await prisma.lesson.create({
    data: {
      module_id: targetModuleId,
      title: data?.title?.trim().slice(0, LESSON_PAGE_LIMITS.title) || 'New page',
      sort_order: (maxOrder._max.sort_order ?? -1) + 1,
      content_html: '',
    },
  })

  revalidatePath('/[communitySlug]/classroom/[courseSlug]', 'page')
  return { success: true, lessonId: newLesson.id, courseSlug: course.slug }
}

export type SaveLessonPageResult =
  | {
      success: true
      contentHtml: string
      resources: Array<{ id: string; title: string; file_storage_path: string; file_type: string }>
    }
  | { success: false; error: string }

/** The lesson id a storage path was uploaded for, or null if it isn't one of ours. */
function lessonIdInPath(path: string, pattern: RegExp): string | null {
  return pattern.exec(path)?.[1] ?? null
}

/**
 * Save a classroom page from the editor. The body is sanitized here (and again
 * on read), and uploaded video/resource paths must belong to this lesson — or
 * already be on it (duplicated courses share their original's files) — so an
 * admin can't point a page at another community's paid files.
 */
export async function saveLessonPage(
  lessonId: string,
  input: LessonPageInput & { duration_seconds?: number | null },
): Promise<SaveLessonPageResult> {
  try {
    const user = await getAuthenticatedUser()
    const lesson = await prisma.lesson.findUnique({
      where: { id: lessonId },
      include: { module: true, resources: { select: { file_storage_path: true, file_type: true } } },
    })
    if (!lesson) return { success: false, error: 'Lesson not found.' }

    const allowed = await canManageCourse(lesson.module.course_id, user.id)
    if (!allowed) return { success: false, error: 'Access denied.' }

    const parsed = lessonPageSchema.safeParse(input)
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid page.' }
    }
    const data = parsed.data

    const video = data.video_url || null
    if (
      video &&
      video !== lesson.video_storage_path &&
      LESSON_VIDEO_PATH.test(video) &&
      lessonIdInPath(video, LESSON_VIDEO_PATH) !== lessonId
    ) {
      return { success: false, error: 'That video belongs to another page.' }
    }

    const existingFiles = new Set(
      lesson.resources.filter((r) => r.file_type === 'file').map((r) => r.file_storage_path),
    )
    const foreignFile = data.resources?.find(
      (r) =>
        r.type === 'file' &&
        !existingFiles.has(r.url) &&
        lessonIdInPath(r.url, LESSON_RESOURCE_PATH) !== lessonId,
    )
    if (foreignFile) return { success: false, error: 'That file belongs to another page.' }

    const contentHtml = sanitizeLessonHtml(data.content_html)
    const videoChanged = video !== lesson.video_storage_path
    const duration =
      typeof input.duration_seconds === 'number' && Number.isFinite(input.duration_seconds) && input.duration_seconds > 0
        ? Math.round(input.duration_seconds)
        : null

    const resources = await prisma.$transaction(async (tx) => {
      await tx.lesson.update({
        where: { id: lessonId },
        data: {
          title: data.title,
          content_html: contentHtml,
          transcript: data.transcript !== undefined ? data.transcript.trim() || null : undefined,
          video_storage_path: video,
          // Keep a known duration unless the video itself changed.
          ...(videoChanged || duration !== null ? { duration_seconds: duration } : {}),
          published: data.published,
        },
      })

      if (data.resources === undefined) return undefined
      await tx.resource.deleteMany({ where: { lesson_id: lessonId } })
      for (const r of data.resources) {
        await tx.resource.create({
          data: { lesson_id: lessonId, title: r.title, file_storage_path: r.url, file_type: r.type },
        })
      }
      return tx.resource.findMany({
        where: { lesson_id: lessonId },
        orderBy: { created_at: 'asc' },
        select: { id: true, title: true, file_storage_path: true, file_type: true },
      })
    })

    // Members hear about a page once it's visible AND has something in it:
    // either it just went draft → published, or a blank published page (fresh
    // from createLessonPage) got its first content. Later edits stay quiet.
    const visible = data.published ?? lesson.published
    const wasBlank = !lesson.content_html && !lesson.video_storage_path
    const hasContent = Boolean(contentHtml || video)
    if (visible && hasContent && (!lesson.published || wasBlank)) {
      await notifyLessonAdded(lesson.module.course_id, user.id)
    }

    revalidatePath('/[communitySlug]/classroom/[courseSlug]', 'page')
    revalidatePath('/[communitySlug]/classroom/[courseSlug]/[lessonId]', 'page')
    await requestIndex({ kind: 'lesson', refId: lessonId })
    return { success: true, contentHtml, resources: resources ?? [] }
  } catch (err) {
    console.error('[saveLessonPage]', err)
    return { success: false, error: 'Failed to save lesson.' }
  }
}

/**
 * Upload an image for insertion into a lesson page. Page bodies embed the URL
 * permanently, so images live in the public `thumbnails` bucket (like course
 * covers); paid files use the private resource bucket instead.
 */
export async function uploadLessonImage(
  lessonId: string,
  formData: FormData,
): Promise<{ success: true; url: string } | { success: false; error: string }> {
  try {
    const user = await getAuthenticatedUser()
    const lesson = await prisma.lesson.findUnique({
      where: { id: lessonId },
      include: { module: true },
    })
    if (!lesson) return { success: false, error: 'Lesson not found.' }

    const allowed = await canManageCourse(lesson.module.course_id, user.id)
    if (!allowed) return { success: false, error: 'Access denied.' }

    const file = formData.get('file')
    if (!(file instanceof File) || file.size === 0) {
      return { success: false, error: 'No file provided.' }
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      return { success: false, error: 'Image must be under 4 MB.' }
    }
    if (!file.type.startsWith('image/')) {
      return { success: false, error: 'Only images are supported.' }
    }

    let image
    try {
      image = await optimizeImageUpload(Buffer.from(await file.arrayBuffer()), 'gallery')
    } catch {
      return { success: false, error: 'Could not read image. Try JPG, PNG, or WebP.' }
    }

    const admin = createAdminClient()
    const path = `lessons/${lessonId}/${randomUUID()}.${image.ext}`
    const { error } = await admin.storage
      .from(LESSON_IMAGE_BUCKET)
      .upload(path, image.buffer, { contentType: image.contentType, cacheControl: '31536000' })

    if (error) {
      console.error('[uploadLessonImage] upload failed', error)
      return { success: false, error: 'Upload failed. Try again.' }
    }

    const publicUrl = admin.storage.from(LESSON_IMAGE_BUCKET).getPublicUrl(path).data.publicUrl
    return { success: true, url: publicUrl }
  } catch (err) {
    console.error('[uploadLessonImage]', err)
    return { success: false, error: 'Failed to upload image.' }
  }
}

/**
 * Signed upload URL for a lesson resource file. Files go straight from the
 * browser to the private bucket (past Vercel's 4.5 MB body cap); members get
 * short-lived signed download links, never a permanent public URL.
 */
export async function getSignedResourceUploadUrl(
  lessonId: string,
  fileName: string,
  fileSize: number,
): Promise<{ signedUrl: string; path: string } | { error: string }> {
  try {
    const user = await getAuthenticatedUser()
    const lesson = await prisma.lesson.findUnique({
      where: { id: lessonId },
      include: { module: true },
    })
    if (!lesson) return { error: 'Lesson not found.' }

    const allowed = await canManageCourse(lesson.module.course_id, user.id)
    if (!allowed) return { error: 'Access denied.' }

    if (!Number.isFinite(fileSize) || fileSize <= 0) return { error: 'No file provided.' }
    if (fileSize > MAX_RESOURCE_BYTES) return { error: 'Files must be under 25 MB.' }

    const safeName = fileName.replace(/[^A-Za-z0-9._-]/g, '_').slice(-120) || 'file'
    const path = `${lessonId}/${Date.now()}-${safeName}`
    const { data, error } = await createAdminClient()
      .storage.from(LESSON_RESOURCE_BUCKET)
      .createSignedUploadUrl(path)
    if (error || !data) {
      console.error('[getSignedResourceUploadUrl]', error)
      return { error: 'Could not start the upload. Try again.' }
    }
    return { signedUrl: data.signedUrl, path }
  } catch (err) {
    console.error('[getSignedResourceUploadUrl]', err)
    return { error: 'Could not start the upload. Try again.' }
  }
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
  if (!lesson) return { error: { form: ['Lesson not found.'] } }

  const allowed = await canManageCourse(lesson.module.course_id, user.id)
  if (!allowed) {
    return { error: { form: ['Access denied.'] } }
  }

  const parsed = lessonSchema.partial().safeParse(data)
  if (!parsed.success) {
    return { error: parsed.error.flatten().fieldErrors as Record<string, string[]> }
  }

  await prisma.lesson.update({ where: { id }, data: parsed.data })
  revalidatePath('/[communitySlug]/classroom/[courseSlug]', 'page')
  revalidatePath('/[communitySlug]/classroom/[courseSlug]/edit', 'page')
  return null
}

export async function deleteLesson(id: string): Promise<ActionState> {
  const user = await getAuthenticatedUser()

  const lesson = await prisma.lesson.findUnique({
    where: { id },
    include: { module: { include: { course: true } } },
  })
  if (!lesson) return { error: { form: ['Lesson not found.'] } }

  const allowed = await canManageCourse(lesson.module.course_id, user.id)
  if (!allowed) {
    return { error: { form: ['Access denied.'] } }
  }

  await prisma.lesson.delete({ where: { id } })
  revalidatePath('/[communitySlug]/classroom/[courseSlug]', 'page')
  revalidatePath('/[communitySlug]/classroom/[courseSlug]/edit', 'page')
  await requestIndex({ kind: 'lesson', refId: id })
  return null
}

export async function reorderLessons(
  moduleId: string,
  orderedIds: string[],
): Promise<void> {
  const user = await getAuthenticatedUser()

  const mod = await getModuleWithCourse(moduleId)
  if (!mod) return

  const allowed = await canManageCourse(mod.course_id, user.id)
  if (!allowed) return

  // Scope every update to this module so foreign lesson ids are ignored.
  await prisma.$transaction(
    orderedIds.map((id, index) =>
      prisma.lesson.updateMany({ where: { id, module_id: moduleId }, data: { sort_order: index } }),
    ),
  )

  revalidatePath('/[communitySlug]/classroom/[courseSlug]', 'page')
  revalidatePath('/[communitySlug]/classroom/[courseSlug]/edit', 'page')
}

type SimpleResult = { success: true } | { success: false; error: string }

async function getManageableLesson(lessonId: string) {
  const user = await getAuthenticatedUser()
  const lesson = await prisma.lesson.findUnique({
    where: { id: lessonId },
    include: { module: true, resources: true },
  })
  if (!lesson) return { ok: false as const, error: 'Lesson not found.' }
  const allowed = await canManageCourse(lesson.module.course_id, user.id)
  if (!allowed) return { ok: false as const, error: 'Access denied.' }
  return { ok: true as const, lesson, userId: user.id }
}

/**
 * Tell members a page became visible in a live community course. Callers
 * decide WHEN (new content / draft → published); this checks the course is
 * published and belongs to a community, then fans out (see lib/notifications).
 */
async function notifyLessonAdded(courseId: string, actorId: string): Promise<void> {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: { status: true, community_id: true },
  })
  if (course?.status === 'published' && course.community_id) {
    await notifyClassroomUpdate({ communityId: course.community_id, actorId, courseId, kind: 'lesson_added' })
  }
}

function revalidateClassroom() {
  revalidatePath('/[communitySlug]/classroom/[courseSlug]', 'page')
  revalidatePath('/[communitySlug]/classroom/[courseSlug]/[lessonId]', 'page')
  revalidatePath('/[communitySlug]/classroom', 'page')
}

/**
 * Move a page to `targetIndex` inside `targetModuleId` (same folder = reorder).
 * Both folders are renumbered 0..n so sort_order stays dense. Drives the
 * sidebar's drag-and-drop and its "Move to folder" menu.
 */
export async function moveLesson(
  lessonId: string,
  targetModuleId: string,
  targetIndex: number,
): Promise<SimpleResult> {
  try {
    const found = await getManageableLesson(lessonId)
    if (!found.ok) return { success: false, error: found.error }
    const { lesson } = found

    const target = await prisma.module.findUnique({ where: { id: targetModuleId } })
    if (!target || target.course_id !== lesson.module.course_id) {
      return { success: false, error: 'Folder not found.' }
    }

    await prisma.$transaction(async (tx) => {
      const siblings = await tx.lesson.findMany({
        where: { module_id: targetModuleId, id: { not: lessonId } },
        orderBy: { sort_order: 'asc' },
        select: { id: true },
      })
      const index = Math.max(0, Math.min(Math.trunc(targetIndex), siblings.length))
      const ordered = [...siblings.slice(0, index).map((l) => l.id), lessonId, ...siblings.slice(index).map((l) => l.id)]

      for (const [i, id] of ordered.entries()) {
        await tx.lesson.update({ where: { id }, data: { module_id: targetModuleId, sort_order: i } })
      }

      if (lesson.module_id !== targetModuleId) {
        const left = await tx.lesson.findMany({
          where: { module_id: lesson.module_id },
          orderBy: { sort_order: 'asc' },
          select: { id: true },
        })
        for (const [i, l] of left.entries()) {
          await tx.lesson.update({ where: { id: l.id }, data: { sort_order: i } })
        }
      }
    })

    revalidateClassroom()
    return { success: true }
  } catch (err) {
    console.error('[moveLesson]', err)
    return { success: false, error: 'Could not move the page.' }
  }
}

/** Copy a page (body, video, resources, transcript) right below the original, as a draft. */
export async function duplicateLesson(
  lessonId: string,
): Promise<{ success: true; lessonId: string } | { success: false; error: string }> {
  try {
    const found = await getManageableLesson(lessonId)
    if (!found.ok) return { success: false, error: found.error }
    const { lesson } = found

    const copy = await prisma.$transaction(async (tx) => {
      await tx.lesson.updateMany({
        where: { module_id: lesson.module_id, sort_order: { gt: lesson.sort_order } },
        data: { sort_order: { increment: 1 } },
      })
      return tx.lesson.create({
        data: {
          module_id: lesson.module_id,
          title: `${lesson.title} (copy)`.slice(0, LESSON_PAGE_LIMITS.title),
          description: lesson.description,
          content_html: lesson.content_html,
          video_storage_path: lesson.video_storage_path,
          duration_seconds: lesson.duration_seconds,
          transcript: lesson.transcript,
          sort_order: lesson.sort_order + 1,
          published: false,
          resources: {
            create: lesson.resources.map((r) => ({
              title: r.title,
              file_storage_path: r.file_storage_path,
              file_type: r.file_type,
            })),
          },
        },
      })
    })

    revalidateClassroom()
    return { success: true, lessonId: copy.id }
  } catch (err) {
    console.error('[duplicateLesson]', err)
    return { success: false, error: 'Could not duplicate the page.' }
  }
}

/** Publish or unpublish a page from the sidebar menu. */
export async function setLessonPublished(lessonId: string, published: boolean): Promise<SimpleResult> {
  try {
    const found = await getManageableLesson(lessonId)
    if (!found.ok) return { success: false, error: found.error }
    await prisma.lesson.update({ where: { id: lessonId }, data: { published } })
    if (published && !found.lesson.published) {
      await notifyLessonAdded(found.lesson.module.course_id, found.userId)
    }
    await requestIndex({ kind: 'lesson', refId: lessonId })
    revalidateClassroom()
    return { success: true }
  } catch (err) {
    console.error('[setLessonPublished]', err)
    return { success: false, error: 'Could not update the page.' }
  }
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
  if (!lesson) return { error: 'Lesson not found' }

  const allowed = await canManageCourse(lesson.module.course_id, user.id)
  if (!allowed) {
    return { error: 'Access denied' }
  }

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
  if (!lesson) return { error: { form: ['Lesson not found'] } }

  const allowed = await canManageCourse(lesson.module.course_id, user.id)
  if (!allowed) {
    return { error: { form: ['Access denied'] } }
  }

  const duration =
    typeof durationSeconds === 'number' && Number.isFinite(durationSeconds) && durationSeconds > 0
      ? Math.round(durationSeconds)
      : null

  await prisma.lesson.update({
    where: { id: lessonId },
    data: {
      video_storage_path: path,
      duration_seconds: duration,
    },
  })

  revalidatePath('/[communitySlug]/classroom/[courseSlug]', 'page')
  revalidatePath('/[communitySlug]/classroom/[courseSlug]/edit', 'page')
  return null
}
