/**
 * One-off pre-beta reset: clears the demo/test content and hands the primary
 * community to a real account.
 *
 *   npx tsx scripts/reset-beta.ts                      # dry run — prints, changes nothing
 *   npx tsx scripts/reset-beta.ts --confirm            # actually does it
 *   npx tsx scripts/reset-beta.ts --owner a@b.com ...  # pick the new owner
 *
 * THIS IS NOT REVERSIBLE. Unlike `scripts/reset-demo.ts` — which only removes
 * generated demo artifacts and can put them back — this deletes real rows that
 * testers created, including the junk communities from the audit (#3). There is no
 * reseed path. Take a Supabase backup first if you want one.
 *
 * WHAT IT KEEPS
 *   • every row in auth.users — nobody loses their login
 *   • every real profile, including teammates' and the seeded creator account
 *   • the `flag-skool` community row and its post categories
 *
 * WHY flag-skool SURVIVES: `/settings/*` and `/u/<handle>` resolve the *primary*
 * community and redirect away unless the viewer is an active member of it
 * specifically (see src/app/settings/layout.tsx). Deleting it would lock everyone
 * out of their own settings, so it is emptied and transferred instead.
 *
 * Safe to re-run: every step is a scoped deleteMany or an upsert, so a partial
 * run can simply be run again.
 */
import * as dotenv from 'dotenv'
dotenv.config({ path: '.env.local' })
dotenv.config({ path: '.env' })

import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { createClient } from '@supabase/supabase-js'

const DATABASE_URL = process.env.DATABASE_URL
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!DATABASE_URL) {
  console.error('Missing DATABASE_URL. Check .env.local')
  process.exit(1)
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: DATABASE_URL }) })

/** The one community that must survive — see the note in the file header. */
const PRIMARY_SLUG = 'flag-skool'

const DEFAULT_OWNER_EMAIL = 'akintundetobi1234@gmail.com'

/** The orphaned seed video every demo lesson pointed at. */
const DEMO_VIDEO_OBJECT = 'demo/sample-lesson.mp4'

// Deterministic demo member ids — must match `demoId()` in prisma/seed-demo.ts,
// the same scoping scripts/reset-demo.ts uses. Real signups get random UUIDs, so
// matching on this exact set is what keeps the profile delete off real accounts.
const DEMO_MEMBER_COUNT = 100
const demoId = (i: number) => `de300000-0000-4000-8000-${String(i).padStart(12, '0')}`
const DEMO_IDS = Array.from({ length: DEMO_MEMBER_COUNT }, (_, i) => demoId(i))

type AuthUser = { id: string; email: string | null }

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`)
  return i >= 0 ? process.argv[i + 1] : undefined
}

/** auth.users isn't in the Prisma schema, so it's read with raw SQL. */
async function authUsers(): Promise<AuthUser[]> {
  return prisma.$queryRaw<AuthUser[]>`SELECT id::text, email FROM auth.users`
}

async function report(ownerEmail: string): Promise<{ doomedCommunityIds: string[]; demoIds: string[] }> {
  const [communities, demoProfiles, users, counts] = await Promise.all([
    prisma.community.findMany({
      select: { id: true, slug: true, name: true, _count: { select: { memberships: true } } },
      orderBy: { created_at: 'asc' },
    }),
    prisma.profile.findMany({
      where: { id: { in: DEMO_IDS } },
      select: { id: true },
    }),
    authUsers(),
    Promise.all([
      prisma.post.count(),
      prisma.comment.count(),
      prisma.like.count(),
      prisma.course.count(),
      prisma.lesson.count(),
      prisma.payment.count(),
      prisma.membership.count(),
      prisma.event.count(),
      prisma.follow.count(),
      prisma.profile.count(),
    ]),
  ])

  const [posts, comments, likes, courses, lessons, payments, memberships, events, follows, profiles] = counts
  const doomed = communities.filter((c) => c.slug !== PRIMARY_SLUG)
  const orphanIds = new Set(users.map((u) => u.id))
  for (const p of await prisma.profile.findMany({ select: { id: true } })) orphanIds.delete(p.id)

  console.log('── Communities ' + '─'.repeat(50))
  for (const c of communities) {
    const mark = c.slug === PRIMARY_SLUG ? 'KEEP (emptied)' : 'DELETE'
    console.log(`  ${mark.padEnd(15)} ${c.slug.padEnd(22)} ${c._count.memberships} member(s)  "${c.name}"`)
  }

  console.log('\n── Content to delete ' + '─'.repeat(44))
  console.log(`  ${posts} posts, ${comments} comments, ${likes} likes, ${follows} follows, ${events} events`)
  console.log(`  ${courses} courses (${lessons} lessons), ${payments} payments, ${memberships} memberships`)
  console.log(`  ${demoProfiles.length} demo member profiles`)

  console.log('\n── Accounts ' + '─'.repeat(53))
  console.log(`  ${users.length} logins kept, all of them`)
  console.log(`  ${profiles - demoProfiles.length} real profiles kept`)
  console.log(`  ${orphanIds.size} login(s) have no profile row — will be backfilled`)
  console.log(`  new owner of ${PRIMARY_SLUG}: ${ownerEmail}`)

  return { doomedCommunityIds: doomed.map((c) => c.id), demoIds: demoProfiles.map((p) => p.id) }
}

async function wipe(doomedCommunityIds: string[], demoIds: string[]): Promise<void> {
  const step = async (label: string, run: () => Promise<{ count: number }>) => {
    const { count } = await run()
    console.log(`  ${label}: ${count}`)
  }

  console.log('\n🧹 Deleting, in foreign-key-safe order...')

  // Enrollments and payments first: both reference Course and Community with no
  // onDelete, so they would block the deletes below.
  await step('enrollments', () => prisma.enrollment.deleteMany({}))
  await step('payments', () => prisma.payment.deleteMany({}))

  // Courses cascade to modules → lessons → resources → lesson progress.
  await step('courses (+modules, lessons, progress)', () => prisma.course.deleteMany({}))

  // These all reference Profile without a cascade, so they must go before the
  // demo profiles do. Deleting posts cascades their comments and likes, but
  // likes/comments are cleared explicitly first so the counts are honest.
  await step('notifications', () => prisma.notification.deleteMany({}))
  await step('likes', () => prisma.like.deleteMany({}))
  await step('comments', () => prisma.comment.deleteMany({}))
  await step('posts', () => prisma.post.deleteMany({}))
  await step('follows', () => prisma.follow.deleteMany({}))
  await step('chat threads (+messages)', () => prisma.chatThread.deleteMany({}))
  await step('events', () => prisma.event.deleteMany({}))
  await step('memberships', () => prisma.membership.deleteMany({}))
  await step('community admins', () => prisma.communityAdmin.deleteMany({}))

  // Now the communities themselves. flag-skool is excluded by id.
  await step('communities', () =>
    prisma.community.deleteMany({ where: { id: { in: doomedCommunityIds } } }),
  )

  // Finally the demo profiles, once nothing references them.
  await step('demo member profiles', () =>
    prisma.profile.deleteMany({ where: { id: { in: demoIds } } }),
  )
}

async function backfillProfiles(): Promise<void> {
  const users = await authUsers()
  const existing = new Set((await prisma.profile.findMany({ select: { id: true } })).map((p) => p.id))
  const missing = users.filter((u) => !existing.has(u.id))

  if (missing.length === 0) {
    console.log('\n✅ Every login already has a profile row.')
    return
  }

  // Signup's ensureProfile has been failing silently for some accounts because the
  // handle_new_user trigger was never installed. Backfill so nobody is stuck with
  // a login that half the app can't resolve.
  console.log(`\n🩹 Backfilling ${missing.length} missing profile row(s)...`)
  for (const user of missing) {
    await prisma.profile.create({
      data: { id: user.id, full_name: user.email?.split('@')[0] ?? 'Member', role: 'student' },
    })
    console.log(`  + ${user.email}`)
  }
}

async function handOver(ownerId: string, ownerEmail: string): Promise<void> {
  console.log(`\n🔑 Handing ${PRIMARY_SLUG} to ${ownerEmail}...`)

  // `creator` is what the settings and profile layouts check for admin rights.
  await prisma.profile.update({ where: { id: ownerId }, data: { role: 'creator' } })

  const community = await prisma.community.update({
    where: { slug: PRIMARY_SLUG },
    data: { owner_id: ownerId },
    select: { id: true },
  })

  await prisma.communityAdmin.upsert({
    where: { community_id_user_id: { community_id: community.id, user_id: ownerId } },
    update: { role: 'owner' },
    create: { community_id: community.id, user_id: ownerId, role: 'owner' },
  })

  // The active membership is the part that keeps /settings/* and /u/<handle>
  // reachable — those layouts redirect without it.
  await prisma.membership.upsert({
    where: { community_id_user_id: { community_id: community.id, user_id: ownerId } },
    update: { status: 'active' },
    create: { community_id: community.id, user_id: ownerId, status: 'active' },
  })

  console.log('  owner, admin row and active membership set')
}

async function removeDemoVideo(): Promise<void> {
  if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
    console.log('\n⚠️  Skipping storage cleanup: Supabase keys not in env.')
    return
  }
  const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const { error } = await supabase.storage.from('videos').remove([DEMO_VIDEO_OBJECT])
  console.log(error ? `\n⚠️  Could not remove ${DEMO_VIDEO_OBJECT}: ${error.message}` : `\n🗑  Removed ${DEMO_VIDEO_OBJECT}`)
}

async function main(): Promise<void> {
  const confirm = process.argv.includes('--confirm')
  const ownerEmail = arg('owner') ?? DEFAULT_OWNER_EMAIL

  const primary = await prisma.community.findUnique({ where: { slug: PRIMARY_SLUG }, select: { id: true } })
  if (!primary) {
    console.error(`No community with slug "${PRIMARY_SLUG}". Refusing to run — the app needs it.`)
    process.exit(1)
  }

  const users = await authUsers()
  const owner = users.find((u) => u.email?.toLowerCase() === ownerEmail.toLowerCase())
  if (!owner) {
    console.error(`No account found for "${ownerEmail}".`)
    console.error('Sign up or log in with that address first, or pass --owner <email>.')
    process.exit(1)
  }

  console.log(`Database: ${DATABASE_URL!.replace(/:[^:@/]+@/, ':****@')}\n`)
  const { doomedCommunityIds, demoIds } = await report(ownerEmail)

  if (!confirm) {
    console.log('\n' + '='.repeat(64))
    console.log('DRY RUN — nothing was changed.')
    console.log('This cannot be undone. Re-run with --confirm to apply it.')
    console.log('='.repeat(64))
    return
  }

  await wipe(doomedCommunityIds, demoIds)
  await backfillProfiles()
  await handOver(owner.id, ownerEmail)
  await removeDemoVideo()

  console.log('\n✅ Reset complete.')
  console.log(`   Log in as ${ownerEmail}, then create your community.`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
