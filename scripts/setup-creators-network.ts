/**
 * Create the private creators' network community (once) and backfill every
 * existing community owner into it. Safe to re-run: it never creates a
 * second network, and the per-user sync is idempotent. Re-run it after
 * assigning admins directly in the database, since that path has no hook.
 *
 * Usage:
 *   npx tsx scripts/setup-creators-network.ts --owner-email staff@flagwares.com
 *   npx tsx scripts/setup-creators-network.ts --dry-run      (report only)
 */

import * as dotenv from 'dotenv'
dotenv.config({ path: '.env.local' })

import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { CREATORS_NETWORK_SLUG } from '../src/lib/creators-network'
import { findCreatorsNetwork, syncCreatorsNetworkMembership } from '../src/lib/creators-network-sync'

const DATABASE_URL = process.env.DATABASE_URL
if (!DATABASE_URL) {
  console.error('Missing DATABASE_URL. Check .env.local')
  process.exit(1)
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: DATABASE_URL }) })

const CATEGORIES = [
  { name: 'Announcements', slug: 'announcements', emoji: '📌', admin_only_posting: true },
  { name: 'Introductions', slug: 'introductions', emoji: '👋', admin_only_posting: false },
  { name: 'Growth tips', slug: 'growth-tips', emoji: '📈', admin_only_posting: false },
  { name: 'Questions', slug: 'questions', emoji: '❓', admin_only_posting: false },
  { name: 'Wins', slug: 'wins', emoji: '🎉', admin_only_posting: false },
]

function argValue(name: string): string | undefined {
  const i = process.argv.indexOf(name)
  return i >= 0 ? process.argv[i + 1] : undefined
}

async function ensureNetwork(ownerEmail: string | undefined, dryRun: boolean): Promise<boolean> {
  const existing = await findCreatorsNetwork(prisma)
  if (existing) {
    console.log(`Network exists (${existing.id}).`)
    return true
  }
  const slugTaken = await prisma.community.findUnique({ where: { slug: CREATORS_NETWORK_SLUG }, select: { id: true } })
  if (slugTaken) {
    console.error(`A non-platform community already uses /${CREATORS_NETWORK_SLUG}. Rename it first.`)
    return false
  }
  if (!ownerEmail) {
    console.error('No network yet: pass --owner-email <staff email> to create it.')
    return false
  }
  const users = await prisma.$queryRaw<{ id: string }[]>`
    SELECT id FROM auth.users WHERE lower(email) = lower(${ownerEmail}) LIMIT 1`
  const ownerId = users[0]?.id
  if (!ownerId || !(await prisma.profile.findUnique({ where: { id: ownerId }, select: { id: true } }))) {
    console.error(`No signed-up profile for ${ownerEmail}.`)
    return false
  }
  if (dryRun) {
    console.log(`[dry-run] Would create /${CREATORS_NETWORK_SLUG} owned by ${ownerEmail}.`)
    return false
  }

  await prisma.$transaction(async (tx) => {
    const network = await tx.community.create({
      data: {
        slug: CREATORS_NETWORK_SLUG,
        name: "Flag School Creators' Network",
        description: 'A private space for everyone running a community on Flag School: share what works, ask for help, meet other creators.',
        owner_id: ownerId,
        is_platform_owned: true,
        is_private: true,
        doors_open: false, // invite-by-role only: joinFree refuses everyone else
        discovery_listed: false,
        price_kobo: 0,
        pricing_type: 'free',
        chat_unlock_level: 1, // new creators can DM each other straight away
        plan: 'pro',
        subscription_status: 'active', // no trial banner, no billing
        trial_ends_at: null,
      },
      select: { id: true },
    })
    await tx.communityAdmin.create({ data: { community_id: network.id, user_id: ownerId, role: 'owner' } })
    await tx.membership.create({ data: { community_id: network.id, user_id: ownerId, status: 'active' } })
    await tx.postCategory.createMany({
      data: CATEGORIES.map((c, i) => ({ ...c, community_id: network.id, sort_order: i })),
    })
  })
  console.log(`Created /${CREATORS_NETWORK_SLUG} owned by ${ownerEmail}.`)
  return true
}

async function main() {
  const dryRun = process.argv.includes('--dry-run')
  const ready = await ensureNetwork(argValue('--owner-email'), dryRun)

  // Everyone who owns a live tenant community (Community.owner_id is the source of truth).
  const owners = await prisma.community.findMany({
    where: { status: { not: 'removed' }, is_platform_owned: false },
    select: { owner_id: true },
  })
  const candidates = Array.from(new Set(owners.map((o) => o.owner_id)))
  console.log(`${candidates.length} qualifying creators found.`)
  if (!ready || dryRun) return

  const tally: Record<string, number> = {}
  for (const userId of candidates) {
    const action = await syncCreatorsNetworkMembership(prisma, userId)
    tally[action] = (tally[action] ?? 0) + 1
  }
  console.log('Sync result:', tally)
}

main()
  .catch((err) => {
    console.error(err)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
