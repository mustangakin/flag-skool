/**
 * Clear Paystack state that only existed in test mode, before going live.
 *
 * Paystack keeps subaccounts, plans and subscriptions separate per mode: a
 * subaccount code created with `sk_test_…` does not exist under `sk_live_…`.
 * Every `paystack_subaccount_code`, `subscription_ref` and `subscription_token`
 * in the database is therefore dangling the moment the live key goes in, and the
 * failures are confusing rather than obvious:
 *
 *   • Paid joins still pass the "is a payout bank connected?" gate in
 *     src/actions/payments.ts, then fail at Paystack with an unknown subaccount.
 *   • Cancelling a subscription silently no-ops against a code live mode has
 *     never heard of.
 *
 * This nulls those columns so each owner re-connects their payout bank against
 * live Paystack (Admin → Settings → Payouts) and re-adds their card. Member
 * payment history is NOT touched — Payment rows stay as the record of what was
 * charged in test mode.
 *
 *   npx tsx scripts/reset-paystack-live.ts --dry-run   # show what would change
 *   npx tsx scripts/reset-paystack-live.ts             # apply
 *
 * Run once, after PAYSTACK_SECRET_KEY is switched to the live key.
 */
import * as dotenv from 'dotenv'
dotenv.config({ path: '.env.local' })
dotenv.config({ path: '.env' })

import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'

const DATABASE_URL = process.env.DATABASE_URL

if (!DATABASE_URL) {
  console.error('Missing DATABASE_URL. Check .env.local')
  process.exit(1)
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: DATABASE_URL }) })
const dryRun = process.argv.includes('--dry-run')

async function main() {
  const affected = await prisma.community.findMany({
    where: {
      OR: [
        { paystack_subaccount_code: { not: null } },
        { subscription_ref: { not: null } },
        { subscription_token: { not: null } },
      ],
    },
    select: {
      slug: true,
      name: true,
      paystack_subaccount_code: true,
      subscription_ref: true,
      subscription_status: true,
    },
  })

  const owners = await prisma.profile.count({
    where: {
      OR: [{ paystack_customer_code: { not: null } }, { paystack_authorization_code: { not: null } }],
    },
  })

  if (affected.length === 0 && owners === 0) {
    console.log('✅ Nothing to clear — no test-mode Paystack state in the database.')
    return
  }

  console.log(`\n${affected.length} communit${affected.length === 1 ? 'y' : 'ies'} with Paystack state:\n`)
  for (const c of affected) {
    const bits = [
      c.paystack_subaccount_code ? `subaccount=${c.paystack_subaccount_code}` : null,
      c.subscription_ref ? `subscription=${c.subscription_ref} (${c.subscription_status ?? 'unknown'})` : null,
    ].filter(Boolean)
    console.log(`  • ${c.name} (/${c.slug}) — ${bits.join(', ')}`)
  }
  console.log(`\n${owners} owner profile(s) with a stored card/customer code.\n`)

  if (dryRun) {
    console.log('--dry-run: nothing written. Re-run without the flag to apply.')
    return
  }

  const [communities, profiles] = await prisma.$transaction([
    prisma.community.updateMany({
      where: {
        OR: [
          { paystack_subaccount_code: { not: null } },
          { subscription_ref: { not: null } },
          { subscription_token: { not: null } },
        ],
      },
      data: {
        paystack_subaccount_code: null,
        subscription_ref: null,
        subscription_token: null,
        // Back to trialing: the owner has no live subscription until they re-add a card.
        subscription_status: 'trialing',
      },
    }),
    prisma.profile.updateMany({
      where: {
        OR: [{ paystack_customer_code: { not: null } }, { paystack_authorization_code: { not: null } }],
      },
      data: {
        paystack_customer_code: null,
        paystack_authorization_code: null,
        card_last4: null,
        card_brand: null,
      },
    }),
  ])

  console.log(`✅ Cleared ${communities.count} communit${communities.count === 1 ? 'y' : 'ies'} and ${profiles.count} profile(s).`)
  console.log('\nNext: each owner reconnects their payout bank (Admin → Settings → Payouts)')
  console.log('and re-adds a card (Billing tab) against live Paystack.')
}

main()
  .catch((e) => {
    console.error('❌', e instanceof Error ? e.message : e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
