import type { Prisma, PrismaClient } from '@prisma/client'
import {
  CREATORS_NETWORK_SLUG,
  networkMembershipAction,
  qualifiesForCreatorsNetwork,
  type NetworkMembershipAction,
} from './creators-network'

/*
 * DB side of the creators' network. Deliberately NOT 'server-only' and takes the
 * Prisma client as a parameter, so scripts/setup-creators-network.ts can reuse
 * the exact same rules for the backfill.
 */

type Db = PrismaClient | Prisma.TransactionClient

/** The network community, or null when it hasn't been set up yet. */
export async function findCreatorsNetwork(db: Db) {
  return db.community.findFirst({
    where: { slug: CREATORS_NETWORK_SLUG, is_platform_owned: true },
    select: { id: true, owner_id: true },
  })
}

/**
 * 'owner' when the user owns at least one live tenant (non-platform) community.
 * Ownership is read ONLY from `Community.owner_id` — the source of truth — never
 * from CommunityAdmin role rows, which could be stale.
 */
async function tenantRoles(db: Db, userId: string): Promise<string[]> {
  const owned = await db.community.count({
    where: { owner_id: userId, status: { not: 'removed' }, is_platform_owned: false },
  })
  return owned > 0 ? ['owner'] : []
}

/**
 * Bring one user's network membership in line with their roles. Safe to call
 * any number of times. No-op when the network doesn't exist, and never touches
 * the network's own staff (its owner and any admins).
 */
export async function syncCreatorsNetworkMembership(
  db: Db,
  userId: string,
): Promise<NetworkMembershipAction> {
  const network = await findCreatorsNetwork(db)
  if (!network || network.owner_id === userId) return 'none'

  const staffRow = await db.communityAdmin.findUnique({
    where: { community_id_user_id: { community_id: network.id, user_id: userId } },
    select: { id: true },
  })
  if (staffRow) return 'none'

  const [roles, existing] = await Promise.all([
    tenantRoles(db, userId),
    db.membership.findUnique({
      where: { community_id_user_id: { community_id: network.id, user_id: userId } },
      select: { status: true },
    }),
  ])

  const action = networkMembershipAction({
    qualifies: qualifiesForCreatorsNetwork(roles),
    existingStatus: existing?.status ?? null,
  })

  const key = { community_id_user_id: { community_id: network.id, user_id: userId } }
  if (action === 'create') {
    await db.membership.create({ data: { community_id: network.id, user_id: userId, status: 'active' } })
  } else if (action === 'reactivate') {
    await db.membership.update({ where: key, data: { status: 'active' } })
  } else if (action === 'remove') {
    await db.membership.update({ where: key, data: { status: 'expired' } })
  }
  return action
}

/** The community's owner — the one person whose network access depends on it. */
export async function communityNetworkUserIds(db: Db, communityId: string): Promise<string[]> {
  const community = await db.community.findUnique({ where: { id: communityId }, select: { owner_id: true } })
  return community ? [community.owner_id] : []
}
