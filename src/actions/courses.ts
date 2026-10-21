'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { prisma } from '@/lib/prisma'
import { notifyClassroomUpdate } from '@/lib/notifications'
import { createCourseSchema, updateCourseSchema } from '@/lib/validations/course'
import { slugify } from '@/lib/utils'
import { requireCommunityAdmin } from '@/lib/guards'
import { canManageCourse } from '@/lib/course-permissions'
import { COURSE_PRICE_OWNER_ONLY } from '@/lib/course-pricing-guard'

type ActionState = { error?: Record<string, string[]> } | null

async function getAuthenticatedCreator() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthenticated')
  return user
}

export async function createCourse(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await getAuthenticatedCreator()

  const rawPrice = formData.get('price_ngn')
  const rawUnlock = formData.get('unlock_level')
  const parsed = createCourseSchema.safeParse({
    title: formData.get('title'),
    description: formData.get('description'),
    price_ngn: rawPrice ? Number(rawPrice) : undefined,
    category: formData.get('category') || undefined,
    slug: formData.get('slug') || undefined,
    unlock_level: rawUnlock ? Number(rawUnlock) : undefined,
  })

  if (!parsed.success) {
    return { error: parsed.error.flatten().fieldErrors as Record<string, string[]> }
  }

  const { title, description, price_ngn, category, slug, unlock_level } = parsed.data
  const courseSlug = slug || slugify(title)
  // Attach the course to the community it's created from, and only for its admins.
  const ctx = await requireCommunityAdmin()
  if (!ctx.ok) return { error: { form: [ctx.error] } }
  const community = ctx.value.community
  if (price_ngn > 0 && ctx.value.role !== 'owner') {
    return { error: { price_ngn: [COURSE_PRICE_OWNER_ONLY] } }
  }

  // Handle optional thumbnail upload
  let thumbnailUrl: string | undefined
  const thumbnailFile = formData.get('thumbnail') as File | null
  if (thumbnailFile && thumbnailFile.size > 0) {
    const adminClient = createAdminClient()
    const ext = thumbnailFile.name.split('.').pop()
    const path = `${user.id}/${Date.now()}.${ext}`
    const buffer = Buffer.from(await thumbnailFile.arrayBuffer())

    const { error: uploadError } = await adminClient.storage
      .from('thumbnails')
      .upload(path, buffer, { contentType: thumbnailFile.type, upsert: false })

    if (uploadError) {
      return { error: { thumbnail: [`Upload failed: ${uploadError.message}`] } }
    }

    const { data: urlData } = adminClient.storage.from('thumbnails').getPublicUrl(path)
    thumbnailUrl = urlData.publicUrl
  }

  try {
    const course = await prisma.course.create({
      data: {
        creator_id: user.id,
        community_id: community.id,
        title,
        slug: courseSlug,
        description,
        price_ngn: price_ngn * 100, // NGN → kobo
        category: category ?? null,
        unlock_level: unlock_level ?? 1,
        thumbnail_url: thumbnailUrl ?? null,
        status: 'draft',
      },
    })
    redirect(`/admin/courses/${course.id}/lessons`)
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown error'
    if (msg.includes('Unique constraint') || msg.includes('unique')) {
      return { error: { slug: ['This slug is already taken. Try a different title.'] } }
    }
    return { error: { form: ['Failed to create course. Please try again.'] } }
  }
}

export async function updateCourse(
  id: string,
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await getAuthenticatedCreator()

  const existing = await prisma.course.findUnique({ where: { id } })
  if (!existing || !(await canManageCourse(id, user.id))) {
    return { error: { form: ['Course not found or access denied.'] } }
  }

  const rawPrice = formData.get('price_ngn')
  const rawUnlock = formData.get('unlock_level')
  const parsed = updateCourseSchema.safeParse({
    id,
    title: formData.get('title') || undefined,
    description: formData.get('description') || undefined,
    price_ngn: rawPrice ? Number(rawPrice) : undefined,
    category: formData.get('category') || undefined,
    slug: formData.get('slug') || undefined,
    unlock_level: rawUnlock ? Number(rawUnlock) : undefined,
  })

  if (!parsed.success) {
    return { error: parsed.error.flatten().fieldErrors as Record<string, string[]> }
  }

  const { title, description, price_ngn, category, slug, unlock_level } = parsed.data

  // Prices are owner-only (owner == the course community's owner_id).
  if (price_ngn !== undefined && price_ngn * 100 !== existing.price_ngn) {
    const community = existing.community_id
      ? await prisma.community.findUnique({ where: { id: existing.community_id }, select: { owner_id: true } })
      : null
    if (community?.owner_id !== user.id) return { error: { price_ngn: [COURSE_PRICE_OWNER_ONLY] } }
  }

  let thumbnailUrl: string | undefined
  const thumbnailFile = formData.get('thumbnail') as File | null
  if (thumbnailFile && thumbnailFile.size > 0) {
    const adminClient = createAdminClient()
    const ext = thumbnailFile.name.split('.').pop()
    const path = `${user.id}/${id}-${Date.now()}.${ext}`
    const buffer = Buffer.from(await thumbnailFile.arrayBuffer())

    const { error: uploadError } = await adminClient.storage
      .from('thumbnails')
      .upload(path, buffer, { contentType: thumbnailFile.type, upsert: true })

    if (uploadError) {
      return { error: { thumbnail: [`Upload failed: ${uploadError.message}`] } }
    }

    const { data: urlData } = adminClient.storage.from('thumbnails').getPublicUrl(path)
    thumbnailUrl = urlData.publicUrl
  }

  try {
    await prisma.course.update({
      where: { id },
      data: {
        ...(title && { title }),
        ...(description && { description }),
        ...(price_ngn !== undefined && { price_ngn: price_ngn * 100 }),
        ...(category !== undefined && { category }),
        ...(slug && { slug }),
        ...(unlock_level !== undefined && { unlock_level }),
        ...(thumbnailUrl && { thumbnail_url: thumbnailUrl }),
      },
    })
    revalidatePath(`/admin/courses/${id}`)
    revalidatePath('/admin/courses')
    return null
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown error'
    if (msg.includes('Unique constraint') || msg.includes('unique')) {
      return { error: { slug: ['This slug is already taken.'] } }
    }
    return { error: { form: ['Failed to update course.'] } }
  }
}

export async function publishCourse(id: string): Promise<ActionState> {
  const user = await getAuthenticatedCreator()

  const course = await prisma.course.findUnique({
    where: { id },
    include: {
      modules: {
        include: { lessons: { where: { video_storage_path: { not: null } } } },
      },
    },
  })

  if (!course || !(await canManageCourse(id, user.id))) {
    return { error: { form: ['Course not found or access denied.'] } }
  }

  const hasVideo = course.modules.some((m) => m.lessons.length > 0)
  if (!hasVideo) {
    return {
      error: {
        form: ['At least one lesson with a video is required before publishing.'],
      },
    }
  }

  await prisma.course.update({ where: { id }, data: { status: 'published' } })
  if (course.community_id && course.status !== 'published') {
    await notifyClassroomUpdate({
      communityId: course.community_id,
      actorId: user.id,
      courseId: course.id,
      kind: 'course_published',
    })
  }
  revalidatePath('/admin/courses')
  revalidatePath(`/courses/${course.slug}`)
  return null
}

export async function deleteCourse(id: string): Promise<void> {
  const user = await getAuthenticatedCreator()

  const course = await prisma.course.findUnique({ where: { id } })
  if (!course || !(await canManageCourse(id, user.id))) return

  await prisma.course.delete({ where: { id } })
  revalidatePath('/admin/courses')
  redirect('/admin/courses')
}
