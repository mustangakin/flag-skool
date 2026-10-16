'use server'

import { prisma } from '@/lib/prisma'
import { requireCommunityAdmin } from '@/lib/guards'
import { can } from '@/lib/community-roles'

export type DashboardStats = {
  adminName: string
  /** Overview */
  memberCount: number
  onlineCount: number
  adminCount: number
  /** null for admins: revenue is owner-only. */
  totalRevenueKobo: number | null
  /** Growth */
  newMembersToday: number
  newMembers7d: number
  newMembers30d: number
  revenue30dKobo: number | null
  posts30d: number
  comments30d: number
  cancelledCount: number
}

type Result = { success: true; value: DashboardStats } | { success: false; error: string }

/** Community-scoped admin dashboard metrics. Admin-guarded, per tenant. */
export async function getCommunityDashboard(): Promise<Result> {
  const ctx = await requireCommunityAdmin()
  if (!ctx.ok) return { success: false, error: ctx.error }
  const communityId = ctx.value.community.id
  const canSeeRevenue = can(ctx.value.role, 'manageMoney')

  const now = Date.now()
  const startOfToday = new Date(new Date().setHours(0, 0, 0, 0))
  const sevenDaysAgo = new Date(now - 7 * 24 * 60 * 60 * 1000)
  const thirtyDaysAgo = new Date(now - 30 * 24 * 60 * 60 * 1000)
  const fiveMinutesAgo = new Date(now - 5 * 60 * 1000)

  const activeIn = { community_id: communityId, status: 'active' as const }

  const [
    profile,
    memberCount,
    onlineCount,
    adminCount,
    totalRevenue,
    newMembersToday,
    newMembers7d,
    newMembers30d,
    revenue30d,
    posts30d,
    comments30d,
    cancelledCount,
  ] = await Promise.all([
    prisma.profile.findUnique({ where: { id: ctx.value.userId }, select: { full_name: true } }),
    prisma.membership.count({ where: activeIn }),
    prisma.membership.count({
      where: { ...activeIn, user: { online_visible: true, last_seen_at: { gte: fiveMinutesAgo } } },
    }),
    prisma.communityAdmin.count({ where: { community_id: communityId, role: { in: ['owner', 'admin'] } } }),
    prisma.payment.aggregate({
      _sum: { amount_kobo: true },
      where: { community_id: communityId, paystack_status: 'success', is_test: false },
    }),
    prisma.membership.count({ where: { ...activeIn, joined_at: { gte: startOfToday } } }),
    prisma.membership.count({ where: { ...activeIn, joined_at: { gte: sevenDaysAgo } } }),
    prisma.membership.count({ where: { ...activeIn, joined_at: { gte: thirtyDaysAgo } } }),
    prisma.payment.aggregate({
      _sum: { amount_kobo: true },
      where: { community_id: communityId, paystack_status: 'success', is_test: false, paid_at: { gte: thirtyDaysAgo } },
    }),
    prisma.post.count({ where: { community_id: communityId, created_at: { gte: thirtyDaysAgo } } }),
    prisma.comment.count({
      where: { post: { community_id: communityId }, created_at: { gte: thirtyDaysAgo } },
    }),
    prisma.membership.count({ where: { community_id: communityId, status: { not: 'active' } } }),
  ])

  return {
    success: true,
    value: {
      adminName: profile?.full_name ?? 'there',
      memberCount,
      onlineCount,
      adminCount,
      totalRevenueKobo: canSeeRevenue ? (totalRevenue._sum.amount_kobo ?? 0) : null,
      newMembersToday,
      newMembers7d,
      newMembers30d,
      revenue30dKobo: canSeeRevenue ? (revenue30d._sum.amount_kobo ?? 0) : null,
      posts30d,
      comments30d,
      cancelledCount,
    },
  }
}
