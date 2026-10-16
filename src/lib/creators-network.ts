/**
 * The creators' network: one private, platform-owned community every community
 * OWNER is auto-added to, so creators can network and share tips.
 * Plain module (rules only) — the DB sync lives in creators-network-sync.ts.
 */

/** URL slug of the network community (reserved, so no tenant can claim it). */
export const CREATORS_NETWORK_SLUG = 'creators-network'

/** Community roles that qualify someone for the network: owners only (admins and moderators don't). */
export const NETWORK_QUALIFYING_ROLES = ['owner'] as const

export function qualifiesForCreatorsNetwork(roles: readonly string[]): boolean {
  return roles.some((r) => (NETWORK_QUALIFYING_ROLES as readonly string[]).includes(r))
}

export type NetworkMembershipAction = 'create' | 'reactivate' | 'remove' | 'none'

/**
 * What to do with a user's network membership.
 * - Qualifies, no row → create.
 * - Qualifies, row `expired` (auto-removed earlier) → reactivate.
 * - Qualifies, row `canceled` → none: staff removed them by hand; respect that.
 * - No longer qualifies, active row → remove (marked `expired`, not deleted,
 *   so a later re-qualification can tell it apart from a staff removal).
 */
export function networkMembershipAction(input: {
  qualifies: boolean
  existingStatus: 'active' | 'canceled' | 'expired' | null
}): NetworkMembershipAction {
  const { qualifies, existingStatus } = input
  if (qualifies) {
    if (existingStatus === null) return 'create'
    if (existingStatus === 'expired') return 'reactivate'
    return 'none'
  }
  return existingStatus === 'active' ? 'remove' : 'none'
}
