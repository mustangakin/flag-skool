import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getCommunity, getCommunityStats, getMembership, isActiveMember } from '@/lib/community'
import { JoinFreeButton } from '@/components/community/join-free-button'
import { JoinPaidButton } from '@/components/community/join-paid-button'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { formatNaira } from '@/lib/utils'

export const metadata: Metadata = {
  title: 'About — Flag Skool',
}

type PageProps = { searchParams: Promise<{ payment?: string }> }

export default async function AboutPage({ searchParams }: PageProps) {
  const community = await getCommunity()
  if (!community) redirect('/')

  const { payment } = await searchParams
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const [stats, membership] = await Promise.all([
    getCommunityStats(community.id),
    user ? getMembership(user.id) : Promise.resolve(null),
  ])

  const alreadyMember = isActiveMember(membership)
  const isFree = community.price_kobo === 0
  const priceLabel = isFree ? 'Free' : `${formatNaira(community.price_kobo)}/mo`
  const awaitingPayment = payment === 'success' && !alreadyMember

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:py-20">
      <Card className="overflow-hidden">
        <div className="aspect-[16/9] w-full bg-gradient-to-br from-accent/30 to-surface-2" />
        <div className="p-6 sm:p-8">
          <h1 className="text-2xl font-bold text-fg">{community.name}</h1>
          {community.description && (
            <p className="mt-3 text-fg-muted">{community.description}</p>
          )}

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
            {alreadyMember ? (
              <Link href="/community">
                <Button size="lg" className="w-full">Go to community</Button>
              </Link>
            ) : awaitingPayment ? (
              <div className="rounded-xl border border-border bg-surface-2 p-4 text-center text-sm text-fg-muted">
                We&apos;re confirming your payment. This can take a moment — refresh
                this page shortly and you&apos;ll be in.
              </div>
            ) : !user ? (
              <Link href={`/signup?redirectTo=/about`}>
                <Button size="lg" className="w-full">Sign up to join</Button>
              </Link>
            ) : isFree ? (
              <JoinFreeButton />
            ) : (
              <JoinPaidButton priceLabel={priceLabel} />
            )}
          </div>
        </div>
      </Card>
    </div>
  )
}
