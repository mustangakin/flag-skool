import 'server-only'

import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { getOwnerBalance } from '@/lib/payouts/balance'
import { MIN_PAYOUT_KOBO, type OwnerBalance } from '@/lib/payouts/ledger'
import { computeRiskSignals, riskScore, type RiskSignal } from '@/lib/platform/signals'

const DAY_MS = 24 * 60 * 60 * 1000
const daysAgo = (n: number) => new Date(Date.now() - n * DAY_MS)

/** Tenant communities only — the platform's own (creators' network) are excluded from stats. */
const TENANT: Prisma.CommunityWhereInput = { is_platform_owned: false }
const EARNING: Prisma.PaymentWhereInput = { paystack_status: 'success', kind: { in: ['membership', 'course'] }, is_test: false }

export type AuditRow = {
  id: string
  action: string
  reason: string | null
  actorName: string
  communityId: string | null
  communityName: string | null
  createdAt: string
}

async function auditRows(where: Prisma.PlatformAuditLogWhereInput, take: number): Promise<AuditRow[]> {
  const rows = await prisma.platformAuditLog.findMany({
    where,
    orderBy: { created_at: 'desc' },
    take,
    select: {
      id: true,
      action: true,
      reason: true,
      community_id: true,
      created_at: true,
      actor: { select: { full_name: true } },
      community: { select: { name: true } },
    },
  })
  return rows.map((r) => ({
    id: r.id,
    action: r.action,
    reason: r.reason,
    actorName: r.actor.full_name ?? 'Admin',
    communityId: r.community_id,
    communityName: r.community?.name ?? null,
    createdAt: r.created_at.toISOString(),
  }))
}

export type NewCommunityRow = {
  id: string
  name: string
  slug: string
  iconPath: string | null
  ownerName: string | null
  createdAt: string
  status: string
  signals: RiskSignal[]
}

export type PlatformOverview = {
  signups: { total: number; d7: number; d30: number }
  communities: { total: number; d7: number; d30: number; flagged: number; removed: number; listed: number }
  activeUsers: { d1: number; d7: number; d30: number }
  dailyActive: { day: string; users: number }[]
  money: { grossKobo: number; platformFeesKobo: number; paidOutKobo: number; inFlightPayouts: number }
  recentAudit: AuditRow[]
  /** What staff should look at next. */
  attention: { flagged: number; risky: number; payoutsReady: number; payoutsStuck: number }
  newestCommunities: NewCommunityRow[]
}

/** Lagos calendar day (YYYY-MM-DD) — matches how presence records activity days. */
function lagosYmd(when: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(when)
}

/** The last `days` Lagos days, oldest first, with zeros for days nobody was active. */
function fillDays(rows: { day: string; users: number }[], days: number): { day: string; users: number }[] {
  const byDay = new Map(rows.map((r) => [r.day, r.users]))
  const out: { day: string; users: number }[] = []
  for (let i = days - 1; i >= 0; i--) {
    const ymd = lagosYmd(daysAgo(i))
    out.push({ day: ymd, users: byDay.get(ymd) ?? 0 })
  }
  return out
}

export async function getPlatformOverview(): Promise<PlatformOverview> {
  const [
    signupsTotal,
    signups7,
    signups30,
    communitiesTotal,
    communities7,
    communities30,
    flagged,
    removed,
    listed,
    active1,
    active7,
    active30,
    activityDays,
    gross,
    paidOut,
    inFlight,
    recentAudit,
  ] = await Promise.all([
    prisma.profile.count(),
    prisma.profile.count({ where: { created_at: { gte: daysAgo(7) } } }),
    prisma.profile.count({ where: { created_at: { gte: daysAgo(30) } } }),
    prisma.community.count({ where: TENANT }),
    prisma.community.count({ where: { ...TENANT, created_at: { gte: daysAgo(7) } } }),
    prisma.community.count({ where: { ...TENANT, created_at: { gte: daysAgo(30) } } }),
    prisma.community.count({ where: { ...TENANT, status: 'flagged' } }),
    prisma.community.count({ where: { ...TENANT, status: 'removed' } }),
    prisma.community.count({ where: { ...TENANT, status: 'active', discovery_listed: true } }),
    prisma.profile.count({ where: { last_seen_at: { gte: daysAgo(1) } } }),
    prisma.profile.count({ where: { last_seen_at: { gte: daysAgo(7) } } }),
    prisma.profile.count({ where: { last_seen_at: { gte: daysAgo(30) } } }),
    prisma.userActivityDay.groupBy({
      by: ['day'],
      where: { day: { gte: daysAgo(14) } },
      _count: { _all: true },
      orderBy: { day: 'asc' },
    }),
    prisma.payment.aggregate({ where: EARNING, _sum: { amount_kobo: true, platform_fee_kobo: true } }),
    prisma.payout.aggregate({ where: { status: 'success', is_test: false }, _sum: { amount_kobo: true } }),
    prisma.payout.count({ where: { status: { in: ['pending', 'processing'] } } }),
    auditRows({}, 8),
  ])

  // Risk ranking + newest list reuse the review query (capped, MVP scale).
  const [review, queue] = await Promise.all([listCommunitiesForReview({}), getPayoutQueue()])
  const byNewest = [...review].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5)

  return {
    signups: { total: signupsTotal, d7: signups7, d30: signups30 },
    communities: { total: communitiesTotal, d7: communities7, d30: communities30, flagged, removed, listed },
    activeUsers: { d1: active1, d7: active7, d30: active30 },
    dailyActive: fillDays(
      activityDays.map((d) => ({ day: d.day.toISOString().slice(0, 10), users: d._count._all })),
      14,
    ),
    money: {
      grossKobo: gross._sum.amount_kobo ?? 0,
      platformFeesKobo: gross._sum.platform_fee_kobo ?? 0,
      paidOutKobo: paidOut._sum.amount_kobo ?? 0,
      inFlightPayouts: inFlight,
    },
    recentAudit,
    attention: {
      flagged,
      risky: review.filter((r) => r.status === 'active' && r.score > 0).length,
      payoutsReady: queue.queue.filter((q) => q.status === 'active' && q.hasPayoutBank && q.balance.availableKobo >= MIN_PAYOUT_KOBO).length,
      payoutsStuck: queue.open.length,
    },
    newestCommunities: byNewest.map((r) => ({
      id: r.id,
      name: r.name,
      slug: r.slug,
      iconPath: r.iconPath,
      ownerName: r.ownerName,
      createdAt: r.createdAt,
      status: r.status,
      signals: r.signals,
    })),
  }
}

export type CommunityReviewRow = {
  id: string
  slug: string
  name: string
  iconPath: string | null
  status: string
  ownerName: string | null
  createdAt: string
  priceKobo: number
  discoveryListed: boolean
  activeMembers: number
  revenueKobo: number
  hasPayoutBank: boolean
  signals: RiskSignal[]
  score: number
}

export type CommunityFilter = { status?: string; q?: string; risky?: boolean }

/** Every tenant community with its risk signals — the console's review list. */
export async function listCommunitiesForReview(filter: CommunityFilter): Promise<CommunityReviewRow[]> {
  const where: Prisma.CommunityWhereInput = { ...TENANT }
  if (filter.status && filter.status !== 'all') where.status = filter.status
  if (filter.q?.trim()) {
    const q = filter.q.trim()
    where.OR = [
      { name: { contains: q, mode: 'insensitive' } },
      { slug: { contains: q, mode: 'insensitive' } },
      { owner: { full_name: { contains: q, mode: 'insensitive' } } },
    ]
  }

  const communities = await prisma.community.findMany({
    where,
    orderBy: { created_at: 'desc' },
    take: 300,
    select: {
      id: true,
      slug: true,
      name: true,
      icon_path: true,
      status: true,
      owner_id: true,
      created_at: true,
      price_kobo: true,
      discovery_listed: true,
      payout_account_name: true,
      payout_recipient_code: true,
      owner: { select: { full_name: true } },
      _count: { select: { posts: true, courses: { where: { status: 'published' } } } },
    },
  })
  if (communities.length === 0) return []

  const ids = communities.map((c) => c.id)
  const ownerIds = Array.from(new Set(communities.map((c) => c.owner_id)))
  const [memberCounts, payments, ownerBursts] = await Promise.all([
    prisma.membership.groupBy({ by: ['community_id', 'status'], where: { community_id: { in: ids } }, _count: { _all: true } }),
    prisma.payment.groupBy({
      by: ['community_id'],
      where: { ...EARNING, community_id: { in: ids } },
      _count: { _all: true },
      _sum: { amount_kobo: true },
    }),
    prisma.community.groupBy({
      by: ['owner_id'],
      where: { owner_id: { in: ownerIds }, created_at: { gte: daysAgo(30) } },
      _count: { _all: true },
    }),
  ])

  const active = new Map<string, number>()
  const ended = new Map<string, number>()
  for (const m of memberCounts) {
    const target = m.status === 'active' ? active : ended
    target.set(m.community_id, (target.get(m.community_id) ?? 0) + m._count._all)
  }
  const payByCommunity = new Map(payments.map((p) => [p.community_id, p]))
  const burstByOwner = new Map(ownerBursts.map((o) => [o.owner_id, o._count._all]))

  const rows = communities.map((c) => {
    const pay = payByCommunity.get(c.id)
    const signals = computeRiskSignals({
      createdAt: c.created_at,
      priceKobo: c.price_kobo,
      discoveryListed: c.discovery_listed,
      ownerName: c.owner.full_name,
      payoutAccountName: c.payout_account_name,
      activeMembers: active.get(c.id) ?? 0,
      paidPayments: pay?._count._all ?? 0,
      contentCount: c._count.posts + c._count.courses,
      ownerRecentCommunities: burstByOwner.get(c.owner_id) ?? 0,
      endedMemberships: ended.get(c.id) ?? 0,
    })
    return {
      id: c.id,
      slug: c.slug,
      name: c.name,
      iconPath: c.icon_path,
      status: c.status,
      ownerName: c.owner.full_name,
      createdAt: c.created_at.toISOString(),
      priceKobo: c.price_kobo,
      discoveryListed: c.discovery_listed,
      activeMembers: active.get(c.id) ?? 0,
      revenueKobo: pay?._sum.amount_kobo ?? 0,
      hasPayoutBank: Boolean(c.payout_recipient_code),
      signals,
      score: riskScore(signals),
    }
  })

  const filtered = filter.risky ? rows.filter((r) => r.score > 0) : rows
  // Riskiest first; newest first within a score.
  return filtered.sort((a, b) => b.score - a.score || b.createdAt.localeCompare(a.createdAt))
}

export type PayoutRow = {
  id: string
  communityId: string
  communityName: string
  amountKobo: number
  status: string
  reference: string
  failureReason: string | null
  createdAt: string
}

async function payoutRows(where: Prisma.PayoutWhereInput, take: number): Promise<PayoutRow[]> {
  const rows = await prisma.payout.findMany({
    where,
    orderBy: { created_at: 'desc' },
    take,
    include: { community: { select: { name: true } } },
  })
  return rows.map((p) => ({
    id: p.id,
    communityId: p.community_id,
    communityName: p.community.name,
    amountKobo: p.amount_kobo,
    status: p.status,
    reference: p.reference,
    failureReason: p.failure_reason,
    createdAt: p.created_at.toISOString(),
  }))
}

export type CommunityDetail = {
  id: string
  slug: string
  name: string
  description: string | null
  status: string
  flagReason: string | null
  flaggedAt: string | null
  removedAt: string | null
  isPlatformOwned: boolean
  createdAt: string
  priceKobo: number
  plan: string
  subscriptionStatus: string | null
  discoveryListed: boolean
  owner: { id: string; name: string | null; handle: string | null; email: string | null; joinedAt: string }
  payout: { accountName: string | null; businessName: string | null; accountLast4: string | null; connected: boolean }
  members: { active: number; ended: number }
  content: { posts: number; publishedCourses: number }
  balance: OwnerBalance
  signals: RiskSignal[]
  payouts: PayoutRow[]
  audit: AuditRow[]
}

export async function getCommunityDetail(id: string): Promise<CommunityDetail | null> {
  const c = await prisma.community.findUnique({
    where: { id },
    include: {
      owner: { select: { id: true, full_name: true, handle: true, created_at: true } },
      _count: { select: { posts: true, courses: { where: { status: 'published' } } } },
    },
  })
  if (!c) return null

  const [members, paymentAgg, ownerBurst, balance, payouts, audit, emailRows] = await Promise.all([
    prisma.membership.groupBy({ by: ['status'], where: { community_id: id }, _count: { _all: true } }),
    prisma.payment.aggregate({ where: { ...EARNING, community_id: id }, _count: { _all: true } }),
    prisma.community.count({ where: { owner_id: c.owner_id, created_at: { gte: daysAgo(30) } } }),
    getOwnerBalance(id),
    payoutRows({ community_id: id }, 20),
    auditRows({ community_id: id }, 50),
    // Owner contact for staff follow-up. Emails live in Supabase's auth schema.
    prisma.$queryRaw<{ email: string | null }[]>`SELECT email FROM auth.users WHERE id = ${c.owner_id}::uuid`,
  ])

  const activeMembers = members.find((m) => m.status === 'active')?._count._all ?? 0
  const endedMembers = members.filter((m) => m.status !== 'active').reduce((s, m) => s + m._count._all, 0)

  return {
    id: c.id,
    slug: c.slug,
    name: c.name,
    description: c.description,
    status: c.status,
    flagReason: c.flag_reason,
    flaggedAt: c.flagged_at?.toISOString() ?? null,
    removedAt: c.removed_at?.toISOString() ?? null,
    isPlatformOwned: c.is_platform_owned,
    createdAt: c.created_at.toISOString(),
    priceKobo: c.price_kobo,
    plan: c.plan,
    subscriptionStatus: c.subscription_status,
    discoveryListed: c.discovery_listed,
    owner: {
      id: c.owner.id,
      name: c.owner.full_name,
      handle: c.owner.handle,
      email: emailRows[0]?.email ?? null,
      joinedAt: c.owner.created_at.toISOString(),
    },
    payout: {
      accountName: c.payout_account_name,
      businessName: c.payout_business_name,
      accountLast4: c.payout_account_number ? c.payout_account_number.slice(-4) : null,
      connected: Boolean(c.payout_recipient_code),
    },
    members: { active: activeMembers, ended: endedMembers },
    content: { posts: c._count.posts, publishedCourses: c._count.courses },
    balance,
    signals: computeRiskSignals({
      createdAt: c.created_at,
      priceKobo: c.price_kobo,
      discoveryListed: c.discovery_listed,
      ownerName: c.owner.full_name,
      payoutAccountName: c.payout_account_name,
      activeMembers,
      paidPayments: paymentAgg._count._all,
      contentCount: c._count.posts + c._count.courses,
      ownerRecentCommunities: ownerBurst,
      endedMemberships: endedMembers,
    }),
    payouts,
    audit,
  }
}

export type PayoutQueueRow = {
  communityId: string
  communityName: string
  status: string
  hasPayoutBank: boolean
  balance: OwnerBalance
}

/**
 * Communities that have earned money, with their live balances. One balance
 * computation per earning community — fine at MVP scale; move to a stored
 * running balance if this list grows into the thousands.
 */
export async function getPayoutQueue(): Promise<{ queue: PayoutQueueRow[]; open: PayoutRow[]; recent: PayoutRow[] }> {
  const earners = await prisma.payment.groupBy({
    by: ['community_id'],
    where: { ...EARNING, community_id: { not: null } },
  })
  const ids = earners.map((e) => e.community_id).filter((id): id is string => !!id)

  const [communities, open, recent] = await Promise.all([
    prisma.community.findMany({
      where: { id: { in: ids }, ...TENANT },
      select: { id: true, name: true, status: true, payout_recipient_code: true },
    }),
    payoutRows({ status: { in: ['pending', 'processing'] } }, 50),
    payoutRows({}, 25),
  ])

  const queue = await Promise.all(
    communities.map(async (c) => ({
      communityId: c.id,
      communityName: c.name,
      status: c.status,
      hasPayoutBank: Boolean(c.payout_recipient_code),
      balance: await getOwnerBalance(c.id),
    })),
  )

  return {
    queue: queue
      .filter((q) => q.balance.availableKobo > 0 || q.balance.onHoldKobo > 0)
      .sort((a, b) => b.balance.availableKobo - a.balance.availableKobo),
    open,
    recent,
  }
}
