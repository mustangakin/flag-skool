import { communityOgImage } from '@/components/seo/community-og'
import { OG_SIZE } from '@/components/seo/og-card'

export const alt = 'Community on Flag Skool'
export const size = OG_SIZE
export const contentType = 'image/png'

export default async function Image({ params }: { params: Promise<{ communitySlug: string }> }) {
  const { communitySlug } = await params
  return communityOgImage(communitySlug)
}
