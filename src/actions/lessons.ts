'use server'

import { randomUUID } from 'crypto'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { prisma } from '@/lib/prisma'
import { lessonSchema } from '@/lib/validations/course'
import { videoExtension, DEFAULT_VIDEO_EXTENSION } from '@/lib/video'
import { optimizeImageUpload } from '@/lib/image-upload'
import { MAX_UPLOAD_BYTES } from '@/lib/shrink-image'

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

  let targetModuleId = moduleId
  if (!targetModuleId) {
    if (course.modules.length > 0) {
      targetModuleId = course.modules[0].id
    } else {
      const newModule = await prisma.module.create({
        data: {
          course_id: courseId,
          title: 'Course Content',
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
      title: data?.title?.trim() || 'New page',
      sort_order: (maxOrder._max.sort_order ?? -1) + 1,
      content_html: '',
    },
  })

  revalidatePath('/[communitySlug]/classroom/[courseSlug]', 'page')
  return { success: true, lessonId: newLesson.id, courseSlug: course.slug }
}

/** Save a lesson page's title, markdown/HTML content, video embed URL, transcript, and resources. */
export async function saveLessonPage(
  lessonId: string,
  data: {
    title: string
    content_html?: string
    video_url?: string
    is_preview?: boolean
    transcript?: string
    resources?: Array<{
      id?: string
      title: string
      url: string
      type: 'link' | 'file'
    }>
  },
): Promise<{ success: true } | { success: false; error: string }> {
  try {
    const user = await getAuthenticatedUser()
    const lesson = await prisma.lesson.findUnique({
      where: { id: lessonId },
      include: { module: { include: { course: true } } },
    })
    if (!lesson) return { success: false, error: 'Lesson not found.' }

    const allowed = await canManageCourse(lesson.module.course_id, user.id)
    if (!allowed) return { success: false, error: 'Access denied.' }

    const title = data.title.trim() || 'Untitled page'
    const videoStoragePath = data.video_url?.trim() || null

    await prisma.$transaction(async (tx) => {
      await tx.lesson.update({
        where: { id: lessonId },
        data: {
          title,
          content_html: data.content_html ?? '',
          description: data.transcript !== undefined ? data.transcript : undefined,
          video_storage_path: videoStoragePath,
          is_preview: data.is_preview ?? false,
        },
      })

      if (data.resources !== undefined) {
        await tx.resource.deleteMany({ where: { lesson_id: lessonId } })
        if (data.resources.length > 0) {
          await tx.resource.createMany({
            data: data.resources.map((r) => ({
              lesson_id: lessonId,
              title: r.title,
              file_storage_path: r.url,
              file_type: r.type,
            })),
          })
        }
      }
    })

    revalidatePath('/[communitySlug]/classroom/[courseSlug]', 'page')
    revalidatePath('/[communitySlug]/classroom/[courseSlug]/[lessonId]', 'page')
    return { success: true }
  } catch (err) {
    console.error('[saveLessonPage]', err)
    return { success: false, error: 'Failed to save lesson.' }
  }
}

/** Upload an image file directly for insertion into a lesson page. */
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
    const path = `lessons/${lessonId}/${user.id}-${randomUUID()}.${image.ext}`
    const { error } = await admin.storage
      .from('media')
      .upload(path, image.buffer, { contentType: image.contentType, cacheControl: '31536000' })

    if (error) {
      console.error('[uploadLessonImage] upload failed', error)
      return { success: false, error: 'Upload failed. Try again.' }
    }

    const publicUrl = admin.storage.from('media').getPublicUrl(path).data.publicUrl
    return { success: true, url: publicUrl }
  } catch (err) {
    console.error('[uploadLessonImage]', err)
    return { success: false, error: 'Failed to upload image.' }
  }
}

/** Upload a resource file (PDF, sheet, zip, etc.) for a lesson. */
export async function uploadLessonResourceFile(
  lessonId: string,
  formData: FormData,
): Promise<{ success: true; url: string; fileName: string } | { success: false; error: string }> {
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
    if (file.size > 25 * 1024 * 1024) {
      return { success: false, error: 'Files must be under 25 MB.' }
    }

    const admin = createAdminClient()
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
    const path = `resources/${lessonId}/${Date.now()}-${safeName}`
    const { error } = await admin.storage
      .from('media')
      .upload(path, Buffer.from(await file.arrayBuffer()), {
        contentType: file.type || 'application/octet-stream',
        cacheControl: '31536000',
      })

    if (error) {
      console.error('[uploadLessonResourceFile] upload failed', error)
      return { success: false, error: 'Upload failed. Try again.' }
    }

    const publicUrl = admin.storage.from('media').getPublicUrl(path).data.publicUrl
    return { success: true, url: publicUrl, fileName: file.name }
  } catch (err) {
    console.error('[uploadLessonResourceFile]', err)
    return { success: false, error: 'Failed to upload resource file.' }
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

  await prisma.$transaction(
    orderedIds.map((id, index) =>
      prisma.lesson.update({ where: { id }, data: { sort_order: index } }),
    ),
  )

  revalidatePath('/[communitySlug]/classroom/[courseSlug]', 'page')
  revalidatePath('/[communitySlug]/classroom/[courseSlug]/edit', 'page')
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
