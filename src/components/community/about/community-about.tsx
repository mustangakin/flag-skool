import type { ReactNode } from 'react'
import type { Community } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { getCommunityStats, getMemberAvatars } from '@/lib/community'
import { parseAboutDescription, parseAboutMedia } from '@/lib/about-media'
import { formatNaira } from '@/lib/utils'
import { CommunityInfoCard } from '@/components/community/community-info-card'
import { AboutPanel } from './about-panel'
import { AboutMeta } from './about-meta'

type CommunityAboutProps = {
  community: Community
  isAdmin: boolean
  /** Replaces the info card's SETTINGS button (the Join button for visitors). */
  cardAction?: ReactNode
  /** Rendered above the About card, e.g. a payment-pending notice. */
  notice?: ReactNode
  /** The public landing has no sticky top bar, so its side card sticks higher. */
  isPublic?: boolean
}

export function priceLabel(community: Pick<Community, 'price_kobo'>): string {
  return community.price_kobo === 0 ? 'Free' : `${formatNaira(community.price_kobo)}/month`
}

/**
 * The About page body, shared by the members' About tab and the public
 * landing at the community root: the gallery + description card on the left,
 * the community info card on the right (Skool's layout).
 */
export async function CommunityAbout({ community, isAdmin, cardAction, notice, isPublic = false }: CommunityAboutProps) {
  const [stats, memberAvatars, owner] = await Promise.all([
    getCommunityStats(community.id),
    getMemberAvatars(community.id),
    prisma.profile.findUnique({
      where: { id: community.owner_id },
      select: { full_name: true, avatar_url: true },
    }),
  ])

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="min-w-0 space-y-4">
        {notice}
        <AboutPanel
          name={community.name}
          media={parseAboutMedia(community.gallery_media)}
          description={parseAboutDescription(community.about_json) ?? ''}
          fallbackDescription={community.description}
          canEdit={isAdmin}
          meta={
            <AboutMeta
              isPrivate={community.is_private}
              memberCount={stats.memberCount}
              priceLabel={priceLabel(community)}
              owner={owner ? { name: owner.full_name || 'Owner', avatarUrl: owner.avatar_url } : null}
            />
          }
        />
      </div>

      <aside>
        <div className={`space-y-4 lg:sticky ${isPublic ? 'lg:top-8' : 'lg:top-20'}`}>
          <CommunityInfoCard
            community={community}
            stats={stats}
            isAdmin={isAdmin}
            memberAvatars={memberAvatars}
            action={cardAction}
            showPoweredBy
          />
        </div>
      </aside>
    </div>
  )
}
