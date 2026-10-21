/**
 * Paystack test → live cutover. Codes created with TEST keys (customers, card
 * authorizations, subscriptions, transfer recipients, legacy subaccounts) do
 * not exist in LIVE mode — using them fails. This clears them so owners
 * re-connect their payout bank and re-add their card against live keys.
 *
 * Payment rows are kept as history but marked is_test, which removes them from
 * owner balances and platform money stats. RUN THIS ONCE, before the first live
 * payment — a second run would also mark real live payments as test.
 *
 * Usage (dry run by default — prints what it would clear):
 *   npx tsx scripts/paystack-live-cutover.ts
 *   npx tsx scripts/paystack-live-cutover.ts --apply
 *
 * Run it right after switching PAYSTACK_SECRET_KEY to sk_live_ — see
 * docs/platform-admin-payments-notifications-audit.md for the full checklist.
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
  const apply = process.argv.includes('--apply')

  const communityWhere = {
    OR: [
      { payout_recipient_code: { not: null } },
      { paystack_subaccount_code: { not: null } },
      { subscription_ref: { not: null } },
    ],
  }
  const profileWhere = {
    OR: [{ paystack_customer_code: { not: null } }, { paystack_authorization_code: { not: null } }],
  }
  const openPayouts = { status: { in: ['pending', 'processing'] } }

  const testPayments = { is_test: false }
  const [communities, profiles, payouts, payments] = await Promise.all([
    prisma.community.count({ where: communityWhere }),
    prisma.profile.count({ where: profileWhere }),
    prisma.payout.count({ where: openPayouts }),
    prisma.payment.count({ where: testPayments }),
  ])
  console.log(`Communities with test payout/subscription codes: ${communities}`)
  console.log(`Profiles with test card/customer codes:          ${profiles}`)
  console.log(`Open (pending/processing) test payouts:          ${payouts}`)
  console.log(`Payments to mark as test (excluded from payouts): ${payments}`)

  if (!apply) {
    console.log('\nDry run. Re-run with --apply to clear them.')
    return
  }
  if (!(process.env.PAYSTACK_SECRET_KEY ?? '').startsWith('sk_live_')) {
    console.error('Refusing to apply: PAYSTACK_SECRET_KEY is not a live key yet. Switch keys first.')
    process.exit(1)
  }
  // One-shot guard: if test rows are already marked, the cutover already ran and
  // any unmarked payment now is a REAL live one.
  const alreadyRan = await prisma.payment.count({ where: { is_test: true } })
  if (alreadyRan > 0 && !process.argv.includes('--force')) {
    console.error('Refusing: the cutover already ran (payments are marked is_test). Re-running would mark live payments as test.')
    process.exit(1)
  }

  await prisma.$transaction([
    prisma.community.updateMany({
      where: communityWhere,
      data: {
        payout_recipient_code: null,
        paystack_subaccount_code: null,
        subscription_ref: null,
        subscription_token: null,
        // Bank details stay as a convenience; the owner just re-confirms them.
      },
    }),
    prisma.profile.updateMany({
      where: profileWhere,
      data: { paystack_customer_code: null, paystack_authorization_code: null, card_last4: null, card_brand: null },
    }),
    // CRITICAL: every payment so far was taken with test keys. Mark them so owner
    // balances never include test money — otherwise staff could disburse REAL
    // money for fake payments.
    prisma.payment.updateMany({ where: testPayments, data: { is_test: true } }),
    // Likewise test payouts: a "successful" test payout must not offset real earnings.
    prisma.payout.updateMany({ where: { is_test: false }, data: { is_test: true } }),
    // Test transfers will never settle in live — fail them so balances are right.
    prisma.payout.updateMany({
      where: openPayouts,
      data: { status: 'failed', failure_reason: 'Voided at Paystack live cutover (test-mode transfer).', completed_at: new Date() },
    }),
  ])
  console.log('Cleared. Owners must re-connect their payout bank (Payouts tab) and card (Billing tab).')
}

main()
  .catch((err) => {
    console.error(err)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
