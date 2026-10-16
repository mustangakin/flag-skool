import 'server-only'

import type { Prisma, PrismaClient } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import {
  BALANCE_CONSUMING_PAYOUT_STATUSES,
  computeOwnerBalance,
  holdCutoff,
  type OwnerBalance,
  type PaymentSums,
} from '@/lib/payouts/ledger'

type Db = PrismaClient | Prisma.TransactionClient

/** Payment kinds whose owner share accrues to a community's payout balance. */
const EARNING_KINDS = ['membership', 'course']

async function sumPayments(db: Db, where: Prisma.PaymentWhereInput): Promise<PaymentSums> {
  const agg = await db.payment.aggregate({
    where,
    _sum: { amount_kobo: true, platform_fee_kobo: true, processing_fee_kobo: true },
  })
  return {
    amountKobo: agg._sum.amount_kobo ?? 0,
    platformFeeKobo: agg._sum.platform_fee_kobo ?? 0,
    processingFeeKobo: agg._sum.processing_fee_kobo ?? 0,
  }
}

/**
 * A community owner's balance, computed fresh from the ledger (payments +
 * payouts) — never stored, so it can't drift. Pass a transaction client to read
 * it under the same lock that creates a payout.
 */
export async function getOwnerBalance(
  communityId: string,
  db: Db = prisma,
  now: Date = new Date(),
): Promise<OwnerBalance> {
  const base: Prisma.PaymentWhereInput = {
    community_id: communityId,
    paystack_status: 'success',
    kind: { in: EARNING_KINDS },
    is_test: false,
  }

  const [all, matured, success, inFlight] = await Promise.all([
    sumPayments(db, base),
    sumPayments(db, { ...base, paid_at: { lte: holdCutoff(now) } }),
    db.payout.aggregate({
      where: { community_id: communityId, status: 'success', is_test: false },
      _sum: { amount_kobo: true },
    }),
    db.payout.aggregate({
      where: {
        community_id: communityId,
        is_test: false,
        status: { in: BALANCE_CONSUMING_PAYOUT_STATUSES.filter((s) => s !== 'success') },
      },
      _sum: { amount_kobo: true },
    }),
  ])

  return computeOwnerBalance({
    all,
    matured,
    payouts: {
      successKobo: success._sum.amount_kobo ?? 0,
      inFlightKobo: inFlight._sum.amount_kobo ?? 0,
    },
  })
}
