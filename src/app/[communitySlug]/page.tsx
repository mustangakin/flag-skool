import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getCommunityBySlug, isActiveMember } from '@/lib/community'
import { prisma } from '@/lib/prisma'
import { JoinFreeButton } from '@/components/community/join-free-button'
import { JoinPaidButton } from '@/components/community/join-paid-button'
import { CommunityAbout, priceLabel } from '@/components/community/about/community-about'
import { Button } from '@/components/ui/button'
import { SiteHeader } from '@/components/layout/site-header'
import { getNavUser } from '@/lib/nav-user'
import { JsonLd } from '@/components/seo/json-ld'
import { appUrl } from '@/lib/app-url'
import { BASE_OPEN_GRAPH, BRAND_NAME, metaDescription } from '@/lib/seo'

type PageProps = {
  params: Promise<{ communitySlug: string }>
  searchParams: Promise<{ payment?: string }>
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { communitySlug } = await params
  const community = await getCommunityBySlug(communitySlug)
  if (!community) return { title: 'Community not found', robots: { index: false } }

  const title = `${community.name} — join the community`
  const description = metaDescription(
    community.description,
    `Join ${community.name} on ${BRAND_NAME} — courses, discussion and live events in one online community.`,
  )
  const url = `/${community.slug}`
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { ...BASE_OPEN_GRAPH, url, title, description },
  }
}

function communityJsonLd(community: { slug: string; name: string; description: string | null; cover_image_path: string | null }) {
  const url = `${appUrl()}/${community.slug}`
  return {
    '@context': 'https://schema.org',
    '@type': 'EducationalOrganization',
    '@id': `${url}#community`,
    name: community.name,
    url,
    description: metaDescription(community.description, `${community.name} on ${BRAND_NAME}.`),
    ...(community.cover_image_path ? { image: community.cover_image_path } : {}),
    memberOf: { '@type': 'Organization', name: BRAND_NAME, url: appUrl() },
  }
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

  const [membership, navUser] = await Promise.all([
    user
      ? prisma.membership.findUnique({
          where: { community_id_user_id: { community_id: community.id, user_id: user.id } },
        })
      : null,
    user ? getNavUser(user.id) : null,
  ])

  // Members skip the landing and go straight into the community.
  if (isActiveMember(membership)) redirect(`/${community.slug}/community`)

  const isFree = community.price_kobo === 0
  const awaitingPayment = payment === 'success'

  const joinAction = awaitingPayment ? null : !user ? (
    <Link href={`/signup?redirectTo=/${community.slug}`}>
      <Button size="lg" className="w-full">
        Sign up to join
      </Button>
    </Link>
  ) : community.status === 'flagged' ? (
    <p role="status" className="rounded-lg bg-danger/10 p-3 text-center text-sm text-danger">
      This community is under review by Flag Skool and isn&apos;t accepting new members.
    </p>
  ) : !community.doors_open ? (
    <p className="rounded-lg bg-surface-2 p-3 text-center text-sm text-fg-muted">
      This community isn&apos;t accepting new members right now.
    </p>
  ) : isFree ? (
    <JoinFreeButton />
  ) : (
    // Collect-then-disburse: payments land in Flag Skool's balance, so paid
    // joins no longer wait for the owner to connect a bank.
    <JoinPaidButton priceLabel={priceLabel(community)} />
  )

  return (
    <>
      <SiteHeader user={navUser} />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <JsonLd data={communityJsonLd(community)} />
      <CommunityAbout
        community={community}
        isAdmin={false}
        isPublic
        cardAction={joinAction}
        notice={
          awaitingPayment && (
            <div role="status" className="rounded-card border border-border bg-surface p-4 text-sm text-fg-muted">
              <p className="font-semibold text-fg">We&apos;re confirming your payment.</p>
              <p className="mt-1">This can take a few minutes. Refresh this page shortly and you&apos;ll be in.</p>
            </div>
          )
        }
      />
      </main>
    </>
  )
}
