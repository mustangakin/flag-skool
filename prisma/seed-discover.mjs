/**
 * Seed the Discover directory: mark Flag Skool as listed and create a handful of
 * demo communities (owned by existing demo members) so the grid has content.
 * Idempotent — safe to re-run. Run: `node prisma/seed-discover.mjs`
 */
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import fs from 'node:fs'

for (const line of fs.readFileSync('.env.local', 'utf8').split('\n')) {
  const m = line.match(/^\s*([A-Z_]+)\s*=\s*"?([^"\n]*)"?\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2]
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) })

const DEMO = [
  { slug: 'ai-automation-lab', name: 'AI Automation Lab', category: 'Tech', priceKobo: 900000, plan: 'pro',
    description: 'Build income-generating AI automations. Weekly builds, templates, and live teardown calls.' },
  { slug: 'naija-founders', name: 'Naija Founders', category: 'Business', priceKobo: 0, plan: 'basic',
    description: 'For Nigerian founders building real businesses. Playbooks, accountability, and warm intros.' },
  { slug: 'freelance-escape', name: 'The Freelance Escape', category: 'Career', priceKobo: 500000, plan: 'basic',
    description: 'Land your first (or next) high-paying client. Proposals, pricing, and outreach that works.' },
  { slug: 'creator-studio', name: 'Creator Studio', category: 'Content creation', priceKobo: 750000, plan: 'pro',
    description: 'Grow an audience and monetize it. Short-form, YouTube, and the systems behind consistency.' },
  { slug: 'wealth-circle', name: 'Wealth Circle', category: 'Money', priceKobo: 1200000, plan: 'pro',
    description: 'Personal finance and investing for Africans. Build, protect, and grow your money.' },
  { slug: 'fit-after-nine', name: 'Fit After 9', category: 'Health & fitness', priceKobo: 0, plan: 'basic',
    description: 'Get fit around a 9-5. Home workouts, meal plans, and a crew that keeps you honest.' },
]

const cover = (n) => `https://picsum.photos/seed/discover-${n}/640/360`
const icon = (seed) => `https://api.dicebear.com/9.x/shapes/svg?seed=${seed}`

async function main() {
  const flagSkool = await prisma.community.findUnique({ where: { slug: 'flag-skool' } })
  if (!flagSkool) throw new Error('flag-skool community not found — seed the base community first')

  // List Flag Skool in Discover.
  await prisma.community.update({
    where: { id: flagSkool.id },
    data: { discovery_listed: true, discovery_category: 'Education', keywords: 'courses, community, africa, creators' },
  })

  // Owners/members come from Flag Skool's existing members (the ~100 demo users).
  const demoMembers = await prisma.membership.findMany({
    where: { community_id: flagSkool.id, status: 'active' },
    orderBy: { joined_at: 'asc' },
    select: { user_id: true },
    take: 60,
  })
  if (demoMembers.length < 6) {
    console.warn('Few members found; counts will be low. Run seed-demo first for richer data.')
  }
  const ids = demoMembers.map((m) => m.user_id)
  const owner = ids[0] ?? flagSkool.owner_id

  for (let i = 0; i < DEMO.length; i++) {
    const d = DEMO[i]
    const community = await prisma.community.upsert({
      where: { slug: d.slug },
      update: {
        discovery_listed: true,
        discovery_category: d.category,
        cover_image_path: cover(i),
        icon_path: icon(d.slug),
      },
      create: {
        slug: d.slug,
        name: d.name,
        description: d.description,
        owner_id: owner,
        is_private: false,
        price_kobo: d.priceKobo,
        pricing_type: d.priceKobo > 0 ? 'subscription' : 'free',
        plan: d.plan,
        subscription_status: 'active',
        discovery_listed: true,
        discovery_category: d.category,
        cover_image_path: cover(i),
        icon_path: icon(d.slug),
        keywords: `${d.category.toLowerCase()}, ${d.name.toLowerCase()}`,
      },
    })

    // Owner is an admin + member.
    await prisma.communityAdmin.upsert({
      where: { community_id_user_id: { community_id: community.id, user_id: owner } },
      update: {},
      create: { community_id: community.id, user_id: owner, role: 'owner' },
    })

    // Give each community a deterministic slice of demo members (varied counts).
    const memberSlice = ids.slice(0, 8 + i * 6)
    for (const uid of memberSlice) {
      await prisma.membership.upsert({
        where: { community_id_user_id: { community_id: community.id, user_id: uid } },
        update: { status: 'active' },
        create: { community_id: community.id, user_id: uid, status: 'active' },
      })
    }
    console.log(`seeded ${d.slug} (${memberSlice.length} members)`)
  }

  const listed = await prisma.community.count({ where: { discovery_listed: true } })
  console.log(`Discover now lists ${listed} communities.`)
  await prisma.$disconnect()
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
