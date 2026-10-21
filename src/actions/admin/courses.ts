'use server'

import { requestIndex } from '@/server/agent/jobs'
import { revalidatePath } from 'next/cache'
import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireCommunityAdmin } from '@/lib/guards'
import { notifyClassroomUpdate } from '@/lib/notifications'
import { slugify } from '@/lib/utils'
import { can } from '@/lib/community-roles'
import { COURSE_PRICE_OWNER_ONLY, changesCoursePricing } from '@/lib/course-pricing-guard'
import { adminCourseSchema, type AdminCourseInput } from '@/lib/validations/admin-course'

type Result<T = undefined> =
  | (T extends undefined ? { success: true } : { success: true; value: T })
  | { success: false; error: string }

/** Map the access type onto the concrete gating columns, clearing the unused ones. */
function accessFields(input: AdminCourseInput) {
  return {
    access_type: input.accessType,
    unlock_level: input.accessType === 'level' ? (input.unlockLevel ?? 1) : 1,
    price_ngn: input.accessType === 'buy' ? (input.priceNgn ?? 0) * 100 : 0, // NGN → kobo
    unlock_after_days: input.accessType === 'time' ? (input.unlockAfterDays ?? null) : null,
  }
}

export async function createCommunityCourse(input: AdminCourseInput): Promise<Result<{ slug: string }>> {
  const parsed = adminCourseSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid course.' }
  }

  const ctx = await requireCommunityAdmin()
  if (!ctx.ok) return { success: false, error: ctx.error }
  const { community, userId, role } = ctx.value
  const data = parsed.data

  const fields = accessFields(data)
  if (!can(role, 'manageMoney') && changesCoursePricing(null, { accessType: fields.access_type, priceKobo: fields.price_ngn })) {
    return { success: false, error: COURSE_PRICE_OWNER_ONLY }
  }

  // Course slugs are globally unique — disambiguate.
  const base = slugify(data.title)
  const existing = await prisma.course.findMany({
    where: { slug: { startsWith: base } },
    select: { slug: true },
  })
  const taken = new Set(existing.map((c) => c.slug))
  let slug = base
  let n = 2
  while (taken.has(slug)) slug = `${base}-${n++}`

  const max = await prisma.course.aggregate({
    where: { community_id: community.id },
    _max: { sort_order: true },
  })

  let createdId: string
  try {
    const created = await prisma.course.create({
      select: { id: true },
      data: {
        creator_id: userId,
        community_id: community.id,
        title: data.title,
        slug,
        description: data.description,
        thumbnail_url: data.coverUrl ?? null,
        sort_order: (max._max.sort_order ?? -1) + 1,
        status: data.published ? 'published' : 'draft',
        ...fields,
      },
    })
    createdId = created.id
  } catch {
    return { success: false, error: 'Could not create the course.' }
  }

  if (data.published) {
    await notifyClassroomUpdate({ communityId: community.id, actorId: userId, courseId: createdId, kind: 'course_published' })
  }

  revalidatePath('/[communitySlug]/classroom', 'page')
  return { success: true, value: { slug } }
}

export async function updateCommunityCourse(id: string, input: AdminCourseInput): Promise<Result> {
  const parsed = adminCourseSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid course.' }
  }

  const ctx = await requireCommunityAdmin()
  if (!ctx.ok) return { success: false, error: ctx.error }

  // Ownership check: the course must belong to this community.
  const course = await prisma.course.findFirst({
    where: { id, community_id: ctx.value.community.id },
    select: { id: true, access_type: true, price_ngn: true, status: true },
  })
  if (!course) return { success: false, error: 'Course not found.' }

  const data = parsed.data
  const fields = accessFields(data)
  const repriced = changesCoursePricing(
    { accessType: course.access_type, priceKobo: course.price_ngn },
    { accessType: fields.access_type, priceKobo: fields.price_ngn },
  )
  if (repriced && !can(ctx.value.role, 'manageMoney')) {
    return { success: false, error: COURSE_PRICE_OWNER_ONLY }
  }

  const update: Prisma.CourseUpdateInput = {
    title: data.title,
    description: data.description,
    thumbnail_url: data.coverUrl ?? null,
    ...fields,
    ...(data.published !== undefined && { status: data.published ? 'published' : 'draft' }),
  }

  try {
    await prisma.course.update({ where: { id }, data: update })
  } catch {
    return { success: false, error: 'Could not save the course.' }
  }

  if (data.published && course.status !== 'published') {
    await notifyClassroomUpdate({
      communityId: ctx.value.community.id,
      actorId: ctx.value.userId,
      courseId: id,
      kind: 'course_published',
    })
  }

  revalidatePath('/[communitySlug]/classroom', 'page')
  return { success: true }
}

export async function setCourseStatus(id: string, published: boolean): Promise<Result> {
  const ctx = await requireCommunityAdmin()
  if (!ctx.ok) return { success: false, error: ctx.error }

  const course = await prisma.course.findFirst({
    where: { id, community_id: ctx.value.community.id },
    select: { id: true, status: true },
  })
  if (!course) return { success: false, error: 'Course not found.' }

  await prisma.course.update({
    where: { id },
    data: { status: published ? 'published' : 'draft' },
  })

  // Only a draft → published transition is news; re-publishing isn't.
  if (published && course.status !== 'published') {
    await notifyClassroomUpdate({
      communityId: ctx.value.community.id,
      actorId: ctx.value.userId,
      courseId: id,
      kind: 'course_published',
    })
  }

  revalidatePath('/[communitySlug]/classroom', 'page')
  await requestIndex({ kind: 'course', refId: id, communityId: ctx.value.community.id })
  return { success: true }
}

export async function deleteCommunityCourse(id: string): Promise<Result> {
  const ctx = await requireCommunityAdmin()
  if (!ctx.ok) return { success: false, error: ctx.error }

  const course = await prisma.course.findFirst({
    where: { id, community_id: ctx.value.community.id },
    select: { id: true, _count: { select: { enrollments: true, payments: true } } },
  })
  if (!course) return { success: false, error: 'Course not found.' }

  // Refuse to destroy a course people have paid for or enrolled in.
  if (course._count.enrollments > 0 || course._count.payments > 0) {
    return {
      success: false,
      error: 'This course has enrollments or payments. Unpublish it instead of deleting.',
    }
  }

  await prisma.course.delete({ where: { id } })
  revalidatePath('/[communitySlug]/classroom', 'page')
  await requestIndex({ kind: 'course', refId: id, communityId: ctx.value.community.id })
  return { success: true }
}

export async function reorderCommunityCourse(id: string, direction: 'left' | 'right'): Promise<Result> {
  const ctx = await requireCommunityAdmin()
  if (!ctx.ok) return { success: false, error: ctx.error }

  const courses = await prisma.course.findMany({
    where: { community_id: ctx.value.community.id },
    orderBy: { sort_order: 'asc' },
    select: { id: true, sort_order: true },
  })

  const index = courses.findIndex((c) => c.id === id)
  if (index === -1) return { success: false, error: 'Course not found.' }

  const targetIndex = direction === 'left' ? index - 1 : index + 1
  if (targetIndex < 0 || targetIndex >= courses.length) {
    return { success: true } // Already at the edge, no-op
  }

  const current = courses[index]
  const target = courses[targetIndex]

  await prisma.$transaction([
    prisma.course.update({ where: { id: current.id }, data: { sort_order: target.sort_order } }),
    prisma.course.update({ where: { id: target.id }, data: { sort_order: current.sort_order } }),
  ])

  revalidatePath('/[communitySlug]/classroom', 'page')
  return { success: true }
}

export async function reorderCommunityCourses(orderedIds: string[]): Promise<Result> {
  const ctx = await requireCommunityAdmin()
  if (!ctx.ok) return { success: false, error: ctx.error }

  const courses = await prisma.course.findMany({
    where: {
      community_id: ctx.value.community.id,
      id: { in: orderedIds },
    },
    select: { id: true },
  })

  const validIds = new Set(courses.map((c) => c.id))
  const filtered = orderedIds.filter((id) => validIds.has(id))

  if (filtered.length === 0) return { success: true }

  await prisma.$transaction(
    filtered.map((id, index) =>
      prisma.course.update({
        where: { id },
        data: { sort_order: index * 10 },
      }),
    ),
  )

  revalidatePath('/[communitySlug]/classroom', 'page')
  return { success: true }
}

export async function duplicateCommunityCourse(id: string): Promise<Result<{ slug: string }>> {
  const ctx = await requireCommunityAdmin()
  if (!ctx.ok) return { success: false, error: ctx.error }

  const original = await prisma.course.findFirst({
    where: { id, community_id: ctx.value.community.id },
    include: {
      modules: {
        include: {
          lessons: {
            include: { resources: true },
          },
        },
      },
    },
  })
  if (!original) return { success: false, error: 'Course not found.' }

  const newTitle = `${original.title} (Copy)`
  const base = slugify(newTitle)
  const existing = await prisma.course.findMany({
    where: { slug: { startsWith: base } },
    select: { slug: true },
  })
  const taken = new Set(existing.map((c) => c.slug))
  let slug = base
  let n = 2
  while (taken.has(slug)) slug = `${base}-${n++}`

  const max = await prisma.course.aggregate({
    where: { community_id: ctx.value.community.id },
    _max: { sort_order: true },
  })

  try {
    await prisma.$transaction(async (tx) => {
      const clonedCourse = await tx.course.create({
        data: {
          creator_id: ctx.value.userId,
          community_id: ctx.value.community.id,
          title: newTitle,
          slug,
          description: original.description,
          thumbnail_url: original.thumbnail_url,
          price_ngn: original.price_ngn,
          unlock_level: original.unlock_level,
          access_type: original.access_type,
          unlock_after_days: original.unlock_after_days,
          sort_order: (max._max.sort_order ?? -1) + 1,
          status: 'draft', // Clones start as draft
          category: original.category,
        },
      })

      for (const mod of original.modules) {
        const clonedMod = await tx.module.create({
          data: {
            course_id: clonedCourse.id,
            title: mod.title,
            sort_order: mod.sort_order,
          },
        })

        for (const lesson of mod.lessons) {
          const clonedLesson = await tx.lesson.create({
            data: {
              module_id: clonedMod.id,
              title: lesson.title,
              description: lesson.description,
              content_html: lesson.content_html,
              video_storage_path: lesson.video_storage_path,
              duration_seconds: lesson.duration_seconds,
              sort_order: lesson.sort_order,
              is_preview: lesson.is_preview,
              published: lesson.published,
              transcript: lesson.transcript,
            },
          })

          for (const res of lesson.resources) {
            await tx.resource.create({
              data: {
                lesson_id: clonedLesson.id,
                title: res.title,
                file_storage_path: res.file_storage_path,
                file_type: res.file_type,
              },
            })
          }
        }
      }
    })
  } catch (err) {
    console.error('[duplicateCommunityCourse]', err)
    return { success: false, error: 'Could not duplicate course.' }
  }

  revalidatePath('/[communitySlug]/classroom', 'page')
  return { success: true, value: { slug } }
}

type UploadResult = { success: true; url: string } | { success: false; error: string }

/** Upload a course cover image to the thumbnails bucket. */
export async function uploadCourseCover(formData: FormData): Promise<UploadResult> {
  const ctx = await requireCommunityAdmin()
  if (!ctx.ok) return { success: false, error: ctx.error }

  const file = formData.get('file')
  if (!(file instanceof File) || file.size === 0) return { success: false, error: 'No file provided.' }
  if (file.size > 5 * 1024 * 1024) return { success: false, error: 'Image must be under 5 MB.' }
  if (!file.type.startsWith('image/')) return { success: false, error: 'File must be an image.' }

  const admin = createAdminClient()
  const ext = file.name.split('.').pop() ?? 'png'
  const path = `${ctx.value.community.id}/course-${Date.now()}.${ext}`
  const buffer = Buffer.from(await file.arrayBuffer())

  const { error } = await admin.storage
    .from('thumbnails')
    .upload(path, buffer, { contentType: file.type, upsert: true })
  if (error) return { success: false, error: `Upload failed: ${error.message}` }

  const { data } = admin.storage.from('thumbnails').getPublicUrl(path)
  return { success: true, url: data.publicUrl }
}
