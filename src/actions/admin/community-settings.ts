'use server'

import { requestIndex } from '@/server/agent/jobs'
import { revalidatePath } from 'next/cache'
import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireCommunityAdmin } from '@/lib/guards'
import { can } from '@/lib/community-roles'
import { isListingQualified, missingListingItems, type ListingFields } from '@/lib/discovery-listing'
import { isProPlan } from '@/lib/plans'
import { optimizeImageUpload, type UploadKind } from '@/lib/image-upload'
import { MAX_UPLOAD_BYTES } from '@/lib/shrink-image'
import { communitySettingsSchema, type CommunitySettingsInput } from '@/lib/validations/community'

type Result = { success: true } | { success: false; error: string }
/** `notice` explains a side effect, e.g. the community was taken out of Discover. */
type SettingsResult = { success: true; notice?: string } | { success: false; error: string }

const ASSET_BUCKET = 'community-assets'
// icon/cover: General settings. gallery: About page media. event: calendar event covers.
const ASSET_KINDS = new Set<string>(['icon', 'cover', 'gallery', 'event'] satisfies UploadKind[])
// Every upload gets a fresh timestamped path, so browsers and the CDN may keep it for a year.
const ASSET_CACHE_SECONDS = String(60 * 60 * 24 * 365)

/**
 * Partial update of the current community's settings. Admin-guarded, per-tenant.
 * Each settings tab calls this with just the fields it owns.
 */
export async function updateCommunitySettings(input: CommunitySettingsInput): Promise<SettingsResult> {
  const parsed = communitySettingsSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid settings.' }
  }

  const ctx = await requireCommunityAdmin()
  if (!ctx.ok) return { success: false, error: ctx.error }
  const { community, role } = ctx.value
  const p = parsed.data

  // Money settings are owner-only; admins run everything else.
  const touchesMoney = p.pricingType !== undefined || p.priceKobo !== undefined || p.affiliatePct !== undefined
  if (touchesMoney && !can(role, 'manageMoney')) {
    return { success: false, error: 'Only the community owner can change pricing and affiliates.' }
  }

  // Pro-only gates (defense-in-depth: the UI hides these on Basic, but the
  // action must reject them too since it's a public boundary).
  const isPro = isProPlan(community.plan)
  if (!isPro && p.slug && p.slug !== community.slug) {
    return { success: false, error: 'A custom URL is a Pro feature. Upgrade to change it.' }
  }
  if (!isPro && p.affiliatePct !== undefined && p.affiliatePct > 0) {
    return { success: false, error: 'Affiliates are a Pro feature. Upgrade to enable them.' }
  }

  // Slug uniqueness (multi-tenant: another community may hold it)
  if (p.slug && p.slug !== community.slug) {
    const taken = await prisma.community.findFirst({
      where: { slug: p.slug, id: { not: community.id } },
      select: { id: true },
    })
    if (taken) return { success: false, error: 'That URL is already taken.' }
  }

  // Discover listing requires a complete profile. Check against the community
  // as it will be after this save.
  const after: ListingFields = {
    iconPath: p.iconPath !== undefined ? p.iconPath : community.icon_path,
    coverImagePath: p.coverImagePath !== undefined ? p.coverImagePath : community.cover_image_path,
    description: p.description !== undefined ? p.description : community.description,
    discoveryCategory: p.discoveryCategory !== undefined ? p.discoveryCategory : community.discovery_category,
    keywords: p.keywords !== undefined ? p.keywords : community.keywords,
  }
  const qualified = isListingQualified(after)
  if (p.discoveryListed === true && !qualified) {
    return {
      success: false,
      error: `Finish these before listing: ${missingListingItems(after).join(', ').toLowerCase()}.`,
    }
  }
  // An edit that removes a required field takes a listed community out of Discover.
  const autoUnlist = p.discoveryListed === undefined && community.discovery_listed && !qualified

  const data: Prisma.CommunityUpdateInput = {
    ...(p.name !== undefined && { name: p.name }),
    ...(p.description !== undefined && { description: p.description }),
    ...(p.slug !== undefined && { slug: p.slug }),
    ...(p.isPrivate !== undefined && { is_private: p.isPrivate }),
    ...(p.rules !== undefined && { rules: p.rules }),
    ...(p.keywords !== undefined && { keywords: p.keywords }),
    ...(p.doorsOpen !== undefined && { doors_open: p.doorsOpen }),
    ...(p.pricingType !== undefined && { pricing_type: p.pricingType }),
    ...(p.priceKobo !== undefined && { price_kobo: p.priceKobo }),
    ...(p.chatUnlockLevel !== undefined && { chat_unlock_level: p.chatUnlockLevel }),
    ...(p.postMinLevel !== undefined && { post_min_level: p.postMinLevel }),
    ...(p.visibleTabs !== undefined && { visible_tabs: p.visibleTabs }),
    ...(p.discoveryListed !== undefined && { discovery_listed: p.discoveryListed }),
    ...(p.discoveryCategory !== undefined && { discovery_category: p.discoveryCategory }),
    ...(p.affiliatePct !== undefined && { affiliate_pct: p.affiliatePct }),
    ...(p.iconPath !== undefined && { icon_path: p.iconPath }),
    ...(p.coverImagePath !== undefined && { cover_image_path: p.coverImagePath }),
    ...(p.links !== undefined && { links: p.links }),
    ...(autoUnlist && { discovery_listed: false }),
  }

  try {
    await prisma.community.update({ where: { id: community.id }, data })
  } catch {
    return { success: false, error: 'Could not save settings.' }
  }

  revalidatePath('/[communitySlug]/community', 'page')
  revalidatePath('/[communitySlug]/members', 'page')
  revalidatePath('/[communitySlug]/about', 'page')
  revalidatePath('/[communitySlug]', 'page')
  revalidatePath('/discover')
  revalidatePath('/')
  if (p.description !== undefined || p.rules !== undefined || p.name !== undefined) {
    await requestIndex({ kind: 'about', refId: community.id, communityId: community.id })
  }
  return autoUnlist
    ? {
        success: true,
        notice: 'Saved. Your community was removed from Discover until its listing checklist is complete.',
      }
    : { success: true }
}

export type ClassroomLinkTarget = {
  slug: string
  title: string
  lessons: { id: string; title: string }[]
}

/**
 * Published courses and their published lessons, for the sidebar-link picker.
 * Admin-guarded and scoped to the current community.
 */
export async function listClassroomLinkTargets(): Promise<
  { success: true; value: ClassroomLinkTarget[] } | { success: false; error: string }
> {
  const ctx = await requireCommunityAdmin()
  if (!ctx.ok) return { success: false, error: ctx.error }

  const courses = await prisma.course.findMany({
    where: { community_id: ctx.value.community.id, status: 'published' },
    orderBy: { sort_order: 'asc' },
    select: {
      slug: true,
      title: true,
      modules: {
        orderBy: { sort_order: 'asc' },
        select: {
          lessons: {
            where: { published: true },
            orderBy: { sort_order: 'asc' },
            select: { id: true, title: true },
          },
        },
      },
    },
  })

  return {
    success: true,
    value: courses.map((c) => ({
      slug: c.slug,
      title: c.title,
      lessons: c.modules.flatMap((m) => m.lessons),
    })),
  }
}

type UploadResult = { success: true; url: string } | { success: false; error: string }

/**
 * Upload a community asset (icon, cover or About gallery image) to Supabase
 * storage and return its public URL. Images are resized to their display size
 * and stored as WebP first. Admin-guarded; the caller persists the URL.
 */
export async function uploadCommunityAsset(formData: FormData): Promise<UploadResult> {
  const ctx = await requireCommunityAdmin()
  if (!ctx.ok) return { success: false, error: ctx.error }

  const file = formData.get('file')
  const kind = String(formData.get('kind') ?? 'cover')
  // The kind becomes part of the storage path, so only known values are allowed.
  if (!ASSET_KINDS.has(kind)) return { success: false, error: 'Unknown upload type.' }
  if (!(file instanceof File) || file.size === 0) {
    return { success: false, error: 'No file provided.' }
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { success: false, error: 'Image must be under 4 MB.' }
  }
  if (!file.type.startsWith('image/')) {
    return { success: false, error: 'File must be an image.' }
  }

  let image
  try {
    image = await optimizeImageUpload(Buffer.from(await file.arrayBuffer()), kind as UploadKind)
  } catch (err) {
    console.error('[uploadCommunityAsset] could not process image', err)
    return { success: false, error: 'That image could not be read. Try a JPG, PNG or WebP.' }
  }

  const admin = createAdminClient()
  const path = `${ctx.value.community.id}/${kind}-${Date.now()}.${image.ext}`

  const { error } = await admin.storage
    .from(ASSET_BUCKET)
    .upload(path, image.buffer, { contentType: image.contentType, cacheControl: ASSET_CACHE_SECONDS, upsert: true })
  if (error) {
    return { success: false, error: `Upload failed: ${error.message}` }
  }

  const { data } = admin.storage.from(ASSET_BUCKET).getPublicUrl(path)
  return { success: true, url: data.publicUrl }
}

/**
 * Persist this admin's per-community notification preferences onto their
 * CommunityAdmin row (delivery is a future concern; this stores the toggles).
 * Owners may not have a CommunityAdmin row, so upsert one scoped to the group.
 */
export async function setAdminNotificationPrefs(prefs: Record<string, boolean>): Promise<Result> {
  const ctx = await requireCommunityAdmin()
  if (!ctx.ok) return { success: false, error: ctx.error }
  const { userId, community, role } = ctx.value

  try {
    await prisma.communityAdmin.upsert({
      where: { community_id_user_id: { community_id: community.id, user_id: userId } },
      update: { notif_prefs: prefs },
      create: { community_id: community.id, user_id: userId, role, notif_prefs: prefs },
    })
  } catch {
    return { success: false, error: 'Could not save notification settings.' }
  }

  return { success: true }
}
