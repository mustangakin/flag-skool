/**
 * Platform moderation states for a community. Plain module — safe on client and
 * server. `flagged` = under review: existing members keep access, but the
 * community is hidden from Discover, takes no new joins or payments, and its
 * payouts are frozen. `removed` = soft-deleted: hidden from everyone (404),
 * data retained so staff can restore it or use it as evidence.
 */

export const COMMUNITY_STATUSES = ['active', 'flagged', 'removed'] as const
export type CommunityStatus = (typeof COMMUNITY_STATUSES)[number]

type StatusFields = { status: string; is_platform_owned?: boolean }

export function isCommunityRemoved(c: StatusFields): boolean {
  return c.status === 'removed'
}

/** New members (free or paid) may join only an active community. */
export function canAcceptNewMembers(c: StatusFields & { doors_open: boolean }): boolean {
  return c.status === 'active' && c.doors_open
}

/** Owner earnings may be disbursed only while the community is active. */
export function canDisbursePayouts(c: StatusFields): boolean {
  return c.status === 'active'
}

/** Staff may flag/remove any community except the platform's own (e.g. the creators' network). */
export function isModeratable(c: StatusFields): boolean {
  return !c.is_platform_owned
}
