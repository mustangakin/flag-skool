/**
 * One-time backfill: give every profile with a null `handle` a unique @handle
 * derived from its name, so all member profiles are reachable at /u/[handle].
 * New profiles get a handle at creation via ensureProfile; this repairs old rows.
 *
 * Usage: npx tsx scripts/backfill-handles.ts
 */

import * as dotenv from 'dotenv'
dotenv.config({ path: '.env.local' })

import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'

const DATABASE_URL = process.env.DATABASE_URL
if (!DATABASE_URL) {
  console.error('Missing DATABASE_URL. Check .env.local')
  process.exit(1)
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: DATABASE_URL }) })

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
}

async function main() {
  const missing = await prisma.profile.findMany({
    where: { handle: null },
    select: { id: true, full_name: true },
  })
  console.log(`Found ${missing.length} profiles without a handle.`)

  // Track handles we assign this run so two null rows don't collide before commit.
  const usedThisRun = new Set<string>()

  for (const p of missing) {
    const base = (slugify(p.full_name ?? '') || 'member').slice(0, 30).replace(/^-+|-+$/g, '') || 'member'
    let handle = base
    let i = 1
    // find a free handle (not in DB and not already assigned this run)
    // eslint-disable-next-line no-await-in-loop
    while (usedThisRun.has(handle) || (await prisma.profile.findUnique({ where: { handle }, select: { id: true } }))) {
      i += 1
      handle = `${base}-${i}`
    }
    usedThisRun.add(handle)
    // eslint-disable-next-line no-await-in-loop
    await prisma.profile.update({ where: { id: p.id }, data: { handle } })
    console.log(`  ${p.full_name ?? '(no name)'} → @${handle}`)
  }

  console.log('Done.')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
