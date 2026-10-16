/**
 * Grant (or revoke) Flag School staff access to the /platform console.
 * The ONLY way to set Profile.is_platform_admin — there is deliberately no UI.
 *
 * Usage:
 *   npx tsx scripts/grant-platform-admin.ts someone@flagwares.com
 *   npx tsx scripts/grant-platform-admin.ts someone@flagwares.com --revoke
 *   npx tsx scripts/grant-platform-admin.ts --list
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

async function main() {
  const args = process.argv.slice(2)

  if (args.includes('--list')) {
    const admins = await prisma.$queryRaw<{ id: string; email: string | null; full_name: string | null }[]>`
      SELECT p.id, u.email, p.full_name FROM profiles p JOIN auth.users u ON u.id = p.id
      WHERE p.is_platform_admin = true ORDER BY u.email`
    if (admins.length === 0) console.log('No platform admins.')
    for (const a of admins) console.log(`${a.email ?? '(no email)'}  ${a.full_name ?? ''}  ${a.id}`)
    return
  }

  const email = args.find((a) => !a.startsWith('--'))
  if (!email) {
    console.error('Usage: npx tsx scripts/grant-platform-admin.ts <email> [--revoke] | --list')
    process.exit(1)
  }
  const revoke = args.includes('--revoke')

  const users = await prisma.$queryRaw<{ id: string }[]>`
    SELECT id FROM auth.users WHERE lower(email) = lower(${email}) LIMIT 1`
  const userId = users[0]?.id
  if (!userId) {
    console.error(`No account with email ${email}. They must sign up first.`)
    process.exit(1)
  }

  const profile = await prisma.profile.findUnique({ where: { id: userId }, select: { id: true } })
  if (!profile) {
    console.error(`${email} has an auth account but no profile row yet. Have them sign in once, then retry.`)
    process.exit(1)
  }

  await prisma.profile.update({ where: { id: userId }, data: { is_platform_admin: !revoke } })
  console.log(`${revoke ? 'Revoked' : 'Granted'} platform admin for ${email} (${userId}).`)
}

main()
  .catch((err) => {
    console.error(err)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
