import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getCommunityAdminRole, getCommunityBySlug, isActiveMember } from '@/lib/community'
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
  searchParams: Promise<{ payment?: string; preview?: string }>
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

  const { payment, preview } = await searchParams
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

  // Admins can open `?preview=1` (Pricing tab → "View as a visitor") to see the
  // join card a visitor sees; everyone else who's a member skips straight in.
  const isPreview =
    preview === '1' && user !== null && (await getCommunityAdminRole(community, user.id)) !== null

  // Members skip the landing and go straight into the community.
  if (isActiveMember(membership) && !isPreview) redirect(`/${community.slug}/community`)

  const isFree = community.price_kobo === 0
  const awaitingPayment = payment === 'success'

  const joinAction = awaitingPayment ? null : !user ? (
    <Link href={`/signup?redirectTo=/${community.slug}`}>
      <Button size="lg" className="w-full">
        Sign up to join
      </Button>
    </Link>
  ) : isFree ? (
    <JoinFreeButton />
  ) : community.paystack_subaccount_code ? (
    <JoinPaidButton priceLabel={priceLabel(community)} communitySlug={community.slug} />
  ) : (
    <p className="rounded-lg bg-surface-2 p-3 text-center text-sm text-fg-muted">
      This community isn&apos;t accepting payments yet. Check back soon.
    </p>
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
          isPreview ? (
            <div role="status" className="rounded-card border border-border bg-surface p-4 text-sm text-fg-muted">
              <p className="font-semibold text-fg">You&apos;re previewing this page as a visitor.</p>
              <p className="mt-1">
                The join card below is what new people see. You&apos;re already a member, so it won&apos;t charge you.
              </p>
            </div>
          ) : awaitingPayment && (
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
