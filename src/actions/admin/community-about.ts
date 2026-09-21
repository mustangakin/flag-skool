'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { requireCommunityAdmin } from '@/lib/guards'
import {
  ABOUT_DESCRIPTION_MAX,
  MAX_ABOUT_MEDIA,
  toAboutMediaItem,
  type AboutMediaItem,
} from '@/lib/about-media'

type Result = { success: true } | { success: false; error: string }

const aboutSchema = z.object({
  description: z.string().trim().max(ABOUT_DESCRIPTION_MAX, `Keep the description under ${ABOUT_DESCRIPTION_MAX} characters.`),
  media: z.array(z.unknown()).max(MAX_ABOUT_MEDIA, `The gallery holds up to ${MAX_ABOUT_MEDIA} items.`),
})

/** Public URL prefix for images this community uploaded (uploadCommunityAsset). */
function ownAssetPrefix(communityId: string): string | null {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL
  return base ? `${base.replace(/\/+$/, '')}/storage/v1/object/public/community-assets/${communityId}/` : null
}

/**
 * Save the About page: the long description and the media gallery (images +
 * linked videos), in display order. Admin-guarded and per-tenant.
 */
export async function saveAboutPage(input: { description: string; media: unknown[] }): Promise<Result> {
  const parsed = aboutSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid About page.' }
  }

  const ctx = await requireCommunityAdmin()
  if (!ctx.ok) return { success: false, error: ctx.error }
  const { community } = ctx.value

  const prefix = ownAssetPrefix(community.id)
  const media: AboutMediaItem[] = []
  for (const raw of parsed.data.media) {
    const item = toAboutMediaItem(raw)
    if (!item) return { success: false, error: 'One of the gallery items is not a valid image or video link.' }
    // Images must be ones uploaded to this community's storage, not hot-linked.
    if (item.kind === 'image' && (!prefix || !item.url.startsWith(prefix))) {
      return { success: false, error: 'Gallery images must be uploaded here.' }
    }
    media.push(item)
  }

  const description = parsed.data.description
  try {
    await prisma.community.update({
      where: { id: community.id },
      data: {
        gallery_media: media,
        about_json: description ? { description } : { description: null },
      },
    })
  } catch {
    return { success: false, error: 'Could not save the About page.' }
  }

  revalidatePath('/[communitySlug]/about', 'page')
  revalidatePath('/[communitySlug]', 'page')
  return { success: true }
}
