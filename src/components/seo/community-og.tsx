import { ImageResponse } from 'next/og'
import { getCommunityBySlug } from '@/lib/community'
import { metaDescription } from '@/lib/seo'
import { OgCard, OG_SIZE } from './og-card'

// Satori (next/og) decodes PNG/JPEG/GIF; anything else falls back to the plain card.
const SUPPORTED_COVER_TYPES = ['image/png', 'image/jpeg', 'image/gif']
const COVER_FETCH_TIMEOUT_MS = 4000

/** Inline the cover as a data URL so a broken or unsupported image can't fail the whole render. */
async function loadCover(url: string | null): Promise<string | null> {
  if (!url) return null
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(COVER_FETCH_TIMEOUT_MS) })
    const type = res.headers.get('content-type')?.split(';')[0]?.trim() ?? ''
    if (!res.ok || !SUPPORTED_COVER_TYPES.includes(type)) return null
    const bytes = Buffer.from(await res.arrayBuffer()).toString('base64')
    return `data:${type};base64,${bytes}`
  } catch {
    return null
  }
}

/** Share card for a community landing page: its name, blurb and cover. */
export async function communityOgImage(slug: string): Promise<ImageResponse> {
  const community = await getCommunityBySlug(slug)
  const title = community?.name ?? 'Community'
  const subtitle = metaDescription(community?.description, 'Courses, discussion and live events in one community.')
  const coverUrl = await loadCover(community?.cover_image_path ?? null)
  return new ImageResponse(<OgCard title={title} subtitle={subtitle} coverUrl={coverUrl} />, OG_SIZE)
}
