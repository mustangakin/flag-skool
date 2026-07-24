'use server'

import { revalidatePath } from 'next/cache'
import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireCommunityAdmin } from '@/lib/guards'
import { slugify } from '@/lib/utils'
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
  const { community, userId } = ctx.value
  const data = parsed.data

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

  try {
    await prisma.course.create({
      data: {
        creator_id: userId,
        community_id: community.id,
        title: data.title,
        slug,
        description: data.description,
        thumbnail_url: data.coverUrl ?? null,
        sort_order: (max._max.sort_order ?? -1) + 1,
        status: data.published ? 'published' : 'draft',
        ...accessFields(data),
      },
    })
  } catch {
    return { success: false, error: 'Could not create the course.' }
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
    select: { id: true },
  })
  if (!course) return { success: false, error: 'Course not found.' }

  const data = parsed.data
  const update: Prisma.CourseUpdateInput = {
    title: data.title,
    description: data.description,
    thumbnail_url: data.coverUrl ?? null,
    ...accessFields(data),
    ...(data.published !== undefined && { status: data.published ? 'published' : 'draft' }),
  }

  try {
    await prisma.course.update({ where: { id }, data: update })
  } catch {
    return { success: false, error: 'Could not save the course.' }
  }

  revalidatePath('/[communitySlug]/classroom', 'page')
  return { success: true }
}

export async function setCourseStatus(id: string, published: boolean): Promise<Result> {
  const ctx = await requireCommunityAdmin()
  if (!ctx.ok) return { success: false, error: ctx.error }

  const course = await prisma.course.findFirst({
    where: { id, community_id: ctx.value.community.id },
    select: { id: true },
  })
  if (!course) return { success: false, error: 'Course not found.' }

  await prisma.course.update({
    where: { id },
    data: { status: published ? 'published' : 'draft' },
  })

  revalidatePath('/[communitySlug]/classroom', 'page')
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
  return { success: true }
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
