import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getCommunityBySlug, getCommunityStats, isActiveMember } from '@/lib/community'
import { prisma } from '@/lib/prisma'
import { JoinFreeButton } from '@/components/community/join-free-button'
import { JoinPaidButton } from '@/components/community/join-paid-button'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { formatNaira } from '@/lib/utils'

type PageProps = {
  params: Promise<{ communitySlug: string }>
  searchParams: Promise<{ payment?: string }>
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { communitySlug } = await params
  const community = await getCommunityBySlug(communitySlug)
  return { title: community ? `About — ${community.name}` : 'Community' }
}

/** Public about/join landing at the community root (skool.com/{group}). */
export default async function CommunityAboutPage({ params, searchParams }: PageProps) {
  const { communitySlug } = await params
  const community = await getCommunityBySlug(communitySlug)
  if (!community) notFound()

  const { payment } = await searchParams
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const [stats, membership] = await Promise.all([
    getCommunityStats(community.id),
    user
      ? prisma.membership.findUnique({
          where: { community_id_user_id: { community_id: community.id, user_id: user.id } },
        })
      : Promise.resolve(null),
  ])

  // Members skip the landing and go straight into the community.
  if (isActiveMember(membership)) redirect(`/${community.slug}/community`)

  const isFree = community.price_kobo === 0
  const priceLabel = isFree ? 'Free' : `${formatNaira(community.price_kobo)}/mo`
  const awaitingPayment = payment === 'success'

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:py-20">
      <Card className="overflow-hidden">
        <div className="aspect-[16/9] w-full bg-gradient-to-br from-accent/30 to-surface-2" />
        <div className="p-6 sm:p-8">
          <h1 className="text-2xl font-bold text-fg">{community.name}</h1>
          {community.description && <p className="mt-3 text-fg-muted">{community.description}</p>}

          <div className="mt-6 grid grid-cols-3 gap-2 border-y border-border py-4 text-center">
            <div>
              <p className="text-lg font-bold text-fg">{stats.memberCount.toLocaleString()}</p>
              <p className="text-xs text-fg-subtle">Members</p>
            </div>
            <div>
              <p className="text-lg font-bold text-fg">{stats.onlineCount.toLocaleString()}</p>
              <p className="text-xs text-fg-subtle">Online</p>
            </div>
            <div>
              <p className="text-lg font-bold text-fg">{priceLabel}</p>
              <p className="text-xs text-fg-subtle">Membership</p>
            </div>
          </div>

          <div className="mt-6">
            {awaitingPayment ? (
              <div className="rounded-xl border border-border bg-surface-2 p-4 text-center text-sm text-fg-muted">
                We&apos;re confirming your payment. This can take a moment — refresh this page
                shortly and you&apos;ll be in.
              </div>
            ) : !user ? (
              <Link href={`/signup?redirectTo=/${community.slug}`}>
                <Button size="lg" className="w-full">
                  Sign up to join
                </Button>
              </Link>
            ) : isFree ? (
              <JoinFreeButton />
            ) : community.paystack_subaccount_code ? (
              <JoinPaidButton priceLabel={priceLabel} />
            ) : (
              <div className="rounded-xl border border-border bg-surface-2 p-4 text-center text-sm text-fg-muted">
                This community isn&apos;t accepting payments yet. Check back soon.
              </div>
            )}
          </div>
        </div>
      </Card>
    </div>
  )
}
