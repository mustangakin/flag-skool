'use server'

import { revalidatePath } from 'next/cache'
import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireCommunityAdmin } from '@/lib/guards'
import { isProPlan } from '@/lib/plans'
import { communitySettingsSchema, type CommunitySettingsInput } from '@/lib/validations/community'

type Result = { success: true } | { success: false; error: string }

const ASSET_BUCKET = 'community-assets'
// icon/cover: General settings. gallery: About page media.
const ASSET_KINDS = new Set(['icon', 'cover', 'gallery'])

/**
 * Partial update of the current community's settings. Admin-guarded, per-tenant.
 * Each settings tab calls this with just the fields it owns.
 */
export async function updateCommunitySettings(input: CommunitySettingsInput): Promise<Result> {
  const parsed = communitySettingsSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid settings.' }
  }

  const ctx = await requireCommunityAdmin()
  if (!ctx.ok) return { success: false, error: ctx.error }
  const { community } = ctx.value
  const p = parsed.data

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
  }

  try {
    await prisma.community.update({ where: { id: community.id }, data })
  } catch {
    return { success: false, error: 'Could not save settings.' }
  }

  revalidatePath('/[communitySlug]/community', 'page')
  revalidatePath('/[communitySlug]/about', 'page')
  revalidatePath('/[communitySlug]', 'page')
  return { success: true }
}

type UploadResult = { success: true; url: string } | { success: false; error: string }

/**
 * Upload a community asset (icon or cover) to Supabase storage and return its
 * public URL. Admin-guarded; the caller persists the URL via updateCommunitySettings.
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
  if (file.size > 5 * 1024 * 1024) {
    return { success: false, error: 'Image must be under 5 MB.' }
  }
  if (!file.type.startsWith('image/')) {
    return { success: false, error: 'File must be an image.' }
  }

  const admin = createAdminClient()
  const ext = file.name.split('.').pop() ?? 'png'
  const path = `${ctx.value.community.id}/${kind}-${Date.now()}.${ext}`
  const buffer = Buffer.from(await file.arrayBuffer())

  const { error } = await admin.storage
    .from(ASSET_BUCKET)
    .upload(path, buffer, { contentType: file.type, upsert: true })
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
