/**
 * Scam-risk signals for the platform console. Pure heuristics over data we
 * already store — they rank communities for human review, they never act on
 * their own. Severity: 'high' signals alone justify a look; 'medium' ones only
 * in combination.
 */

export type RiskSeverity = 'high' | 'medium'

export type RiskSignal = { key: string; label: string; severity: RiskSeverity }

export type SignalInput = {
  createdAt: Date
  priceKobo: number
  discoveryListed: boolean
  ownerName: string | null
  payoutAccountName: string | null
  activeMembers: number
  paidPayments: number
  /** Posts + published courses — evidence the owner is delivering something. */
  contentCount: number
  /** Communities the same owner created in the last 30 days (including this one). */
  ownerRecentCommunities: number
  /** Memberships that ended (canceled/expired). */
  endedMemberships: number
}

const DAY_MS = 24 * 60 * 60 * 1000

/** A price above this (₦20,000) on a brand-new community is worth a look. */
export const HIGH_PRICE_KOBO = 2_000_000

function nameTokens(name: string): Set<string> {
  return new Set(
    name
      .toLowerCase()
      .replace(/[^a-z\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 3),
  )
}

/**
 * True when the bank account name shares no meaningful word with the owner's
 * profile name. Business accounts legitimately differ, hence 'medium'.
 */
export function namesMismatch(ownerName: string | null, accountName: string | null): boolean {
  if (!ownerName || !accountName) return false
  const owner = nameTokens(ownerName)
  const account = nameTokens(accountName)
  if (owner.size === 0 || account.size === 0) return false
  for (const t of owner) if (account.has(t)) return false
  return true
}

export function computeRiskSignals(input: SignalInput, now: Date = new Date()): RiskSignal[] {
  const signals: RiskSignal[] = []
  const ageDays = (now.getTime() - input.createdAt.getTime()) / DAY_MS

  if (ageDays < 7 && input.priceKobo >= HIGH_PRICE_KOBO) {
    signals.push({ key: 'new_high_price', label: 'New community with a high price', severity: 'high' })
  }
  if (input.paidPayments > 0 && input.contentCount === 0) {
    signals.push({ key: 'paid_no_content', label: 'Taking payments with no posts or courses', severity: 'high' })
  }
  if (input.ownerRecentCommunities >= 3) {
    signals.push({ key: 'owner_burst', label: 'Owner created 3+ communities in 30 days', severity: 'high' })
  }
  if (namesMismatch(input.ownerName, input.payoutAccountName)) {
    signals.push({ key: 'name_mismatch', label: "Payout account name doesn't match owner", severity: 'medium' })
  }
  if (ageDays < 7 && input.discoveryListed && input.priceKobo > 0) {
    signals.push({ key: 'new_listed_paid', label: 'New, paid and listed in Discover', severity: 'medium' })
  }
  const totalEver = input.activeMembers + input.endedMemberships
  if (totalEver >= 5 && input.endedMemberships / totalEver >= 0.5) {
    signals.push({ key: 'high_churn', label: 'Half or more of members have left', severity: 'medium' })
  }

  return signals
}

/** Sort key: high signals weigh 3, medium 1. */
export function riskScore(signals: RiskSignal[]): number {
  return signals.reduce((sum, s) => sum + (s.severity === 'high' ? 3 : 1), 0)
}
