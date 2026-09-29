import { ImageResponse } from 'next/og'
import { OgCard, OG_SIZE } from '@/components/seo/og-card'
import { BRAND_NAME } from '@/lib/seo'

export const alt = `${BRAND_NAME} — online school & paid community platform for Africa`
export const size = OG_SIZE
export const contentType = 'image/png'

const OG_SUBTITLE = 'For African creators: teach courses, run an AI community, and get paid in naira.'

export default function Image() {
  return new ImageResponse(<OgCard title="Build a paid community & online school" subtitle={OG_SUBTITLE} />, size)
}
