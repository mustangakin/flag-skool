import { MIN_PAYOUT_KOBO } from '@/lib/payouts/ledger'
import { formatNaira } from '@/lib/utils'

/** Why a community can't be paid out right now, or null when it can. */
export function payoutBlockedReason(input: {
  status: string
  hasPayoutBank: boolean
  availableKobo: number
}): string | null {
  if (input.status !== 'active') return `Frozen (${input.status})`
  if (!input.hasPayoutBank) return 'No payout bank connected'
  if (input.availableKobo < MIN_PAYOUT_KOBO) return `Below ${formatNaira(MIN_PAYOUT_KOBO)} minimum`
  return null
}
