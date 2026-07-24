import type { Metadata } from 'next'
import { ComingSoon } from '@/components/community/coming-soon'

export const metadata: Metadata = { title: 'Map — Flag Skool' }

export default function MapPage() {
  return <ComingSoon title="Member map" description="See where members are around the world — coming soon." />
}
