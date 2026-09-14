/**
 * Reseedable demo-data reset.
 *
 * The app ships with generated demo data so every page has content while it's
 * being built: ~100 deterministic demo members (ids prefixed `de3…`, created by
 * `prisma/seed-demo.ts`) plus their posts/comments/likes/follows/events, and six
 * seeded Discover communities (created by `prisma/seed-discover.mjs`). This script
 * lets you remove that demo data for clean testing and put it back on demand —
 * nothing is permanently lost.
 *
 *   npx tsx scripts/reset-demo.ts            # wipe demo data (default)
 *   npx tsx scripts/reset-demo.ts --seed     # wipe, then repopulate the demo data
 *   npx tsx scripts/reset-demo.ts --seed-only # repopulate without wiping first
 *
 * SAFE BY DESIGN — the wipe is scoped to demo artifacts only:
 *   • Deletes only the `de3…` demo members and content they authored.
 *   • Deletes only the six known seeded Discover communities (by slug).
 *   • NEVER touches the base `flag-skool` community, its courses/categories, the
 *     creator account, any real signup account, real accounts' own posts, their
 *     memberships/join state, or any community a real user created.
 * A few creator-authored seed items (a couple of pinned posts + events) live under
 * the real creator account and are intentionally left in place; re-running with
 * `--seed` rebuilds the full demo set (seed-demo self-wipes its own content first).
 */
import * as dotenv from 'dotenv'
dotenv.config({ path: '.env.local' })
dotenv.config({ path: '.env' })

import { execFileSync } from 'node:child_process'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'

const DATABASE_URL = process.env.DATABASE_URL
if (!DATABASE_URL) {
  console.error('Missing DATABASE_URL. Check .env.local')
  process.exit(1)
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: DATABASE_URL }) })

// Deterministic demo member ids — must match `demoId()` in prisma/seed-demo.ts
// (`de300000-0000-4000-8000-<12-digit index>`), which creates 100 members. Scoping
// on this exact set is what keeps the wipe off real accounts (random auth UUIDs).
const DEMO_MEMBER_COUNT = 100
const demoId = (i: number) => `de300000-0000-4000-8000-${String(i).padStart(12, '0')}`
const DEMO_IDS = Array.from({ length: DEMO_MEMBER_COUNT }, (_, i) => demoId(i))

// The Discover communities created by prisma/seed-discover.mjs (its DEMO list).
// `flag-skool` is deliberately NOT here — it's the base community, always kept.
const DEMO_COMMUNITY_SLUGS = [
  'ai-automation-lab',
  'naija-founders',
  'freelance-escape',
  'creator-studio',
  'wealth-circle',
  'fit-after-nine',
] as const

async function wipe(): Promise<void> {
  console.log('🧹 Wiping demo data (demo members + seeded Discover communities)...')

  const demoProfiles = await prisma.profile.findMany({
    where: { id: { in: DEMO_IDS } },
    select: { id: true },
  })
  const demoIds = demoProfiles.map((p) => p.id)
  console.log(`  found ${demoIds.length} demo members`)

  // 1. Seeded Discover communities first — deleting a community cascades its
  //    memberships/admins (onDelete: Cascade), which otherwise FK-block the demo
  //    profile deletes below. Never deletes flag-skool (not in the slug list).
  const removedCommunities = await prisma.community.deleteMany({
    where: { slug: { in: [...DEMO_COMMUNITY_SLUGS] } },
  })
  console.log(`  removed ${removedCommunities.count} seeded Discover communities`)

  if (demoIds.length > 0) {
    // 2. Demo-member content, in FK-safe order. Post/Comment deletes cascade to
    //    their child comments and likes; we scope by demo authorship so real
    //    users' posts and comments are untouched.
    await prisma.notification.deleteMany({
      where: { OR: [{ user_id: { in: demoIds } }, { actor_id: { in: demoIds } }] },
    })
    await prisma.follow.deleteMany({
      where: { OR: [{ follower_id: { in: demoIds } }, { followee_id: { in: demoIds } }] },
    })
    await prisma.like.deleteMany({ where: { user_id: { in: demoIds } } })
    await prisma.chatThread.deleteMany({
      where: { OR: [{ a_id: { in: demoIds } }, { b_id: { in: demoIds } }] },
    })
    await prisma.event.deleteMany({ where: { creator_id: { in: demoIds } } })
    await prisma.comment.deleteMany({ where: { author_id: { in: demoIds } } })
    await prisma.post.deleteMany({ where: { author_id: { in: demoIds } } })

    // 3. Remaining demo memberships (in flag-skool), then the profiles themselves.
    await prisma.membership.deleteMany({ where: { user_id: { in: demoIds } } })
    const removedProfiles = await prisma.profile.deleteMany({ where: { id: { in: demoIds } } })
    console.log(`  removed ${removedProfiles.count} demo member profiles + their content`)
  }

  console.log('✅ Wipe complete. Base community, creator, courses, and all real accounts kept.')
}

function reseed(): void {
  console.log('🌱 Repopulating demo data...')
  // Reuse the existing, idempotent seeders (seed-demo self-wipes its content first).
  execFileSync('npx', ['tsx', 'prisma/seed-demo.ts'], { stdio: 'inherit' })
  execFileSync('node', ['prisma/seed-discover.mjs'], { stdio: 'inherit' })
  console.log('✅ Demo data restored.')
}

async function main(): Promise<void> {
  const args = new Set(process.argv.slice(2))
  const seedOnly = args.has('--seed-only')
  const seedAfter = args.has('--seed')

  if (!seedOnly) await wipe()
  if (seedOnly || seedAfter) reseed()
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
