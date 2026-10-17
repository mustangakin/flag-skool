import { beforeEach, describe, expect, test, vi } from 'vitest'

const COMMUNITY_ID = 'comm-1'
const ADMIN_ID = 'admin-1'
const OWNER_ID = 'owner-1'
/** Matches CARD_CAPTURE_KOBO in billing.ts — Paystack's ₦100 minimum. */
const CARD_CAPTURE_KOBO = 10_000

const verifyTransaction = vi.fn()
const refundTransaction = vi.fn()
const profileUpdate = vi.fn()
const profileFindUnique = vi.fn()
const communityFindUnique = vi.fn()

vi.mock('@/lib/guards', () => ({
  requireCommunityAdmin: () =>
    Promise.resolve({
      ok: true,
      value: {
        userId: ADMIN_ID,
        role: 'admin',
        community: { id: COMMUNITY_ID, owner_id: OWNER_ID, slug: 'flag-skool' },
      },
    }),
}))

vi.mock('@/lib/paystack', () => ({
  isPaystackConfigured: () => true,
  verifyTransaction: (...a: unknown[]) => verifyTransaction(...a),
  refundTransaction: (...a: unknown[]) => refundTransaction(...a),
  initializeTransaction: vi.fn(),
  createSubscription: vi.fn(),
  disableSubscription: vi.fn(),
  updateSubaccount: vi.fn(),
  subscriptionPlanCode: () => null,
}))

vi.mock('@/lib/prisma', () => ({
  prisma: {
    profile: {
      update: (...a: unknown[]) => profileUpdate(...a),
      findUnique: (...a: unknown[]) => profileFindUnique(...a),
    },
    community: { findUnique: (...a: unknown[]) => communityFindUnique(...a) },
  },
}))

vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

const { finalizeCardSetup } = await import('../billing')

/** A genuine card-capture transaction started by this admin for this community. */
function ownCardCapture(overrides: Record<string, unknown> = {}) {
  return {
    status: 'success',
    amount: CARD_CAPTURE_KOBO,
    channel: 'card',
    customer: { customer_code: 'CUS_abc', email: 'a@b.com', id: 1 },
    authorization: { authorization_code: 'AUTH_abc', last4: '4081', brand: 'visa', reusable: true, bin: '408408' },
    metadata: { kind: 'billing_card', community_id: COMMUNITY_ID, user_id: ADMIN_ID },
    ...overrides,
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  profileFindUnique.mockResolvedValue(null)
  communityFindUnique.mockResolvedValue(null)
})

describe('finalizeCardSetup — reference binding', () => {
  test('accepts the admin’s own card-capture reference', async () => {
    verifyTransaction.mockResolvedValue(ownCardCapture())

    const res = await finalizeCardSetup('fs-card-123', COMMUNITY_ID)

    expect(res).toEqual({ success: true })
    expect(profileUpdate).toHaveBeenCalledOnce()
    expect(refundTransaction).toHaveBeenCalledWith('fs-card-123')
  })

  test('refuses a membership payment reference — and does NOT refund it', async () => {
    // The exploit this closes: any signed-in user can create a community (making
    // them its owner/admin), buy a ₦35,000 membership elsewhere, then pass that
    // reference here. refundTransaction() with no amount is a FULL refund, so
    // they would get their money back and keep the membership.
    verifyTransaction.mockResolvedValue(
      ownCardCapture({
        amount: 3_500_000,
        metadata: { kind: 'membership', community_id: 'other-community', user_id: ADMIN_ID },
      }),
    )
    vi.spyOn(console, 'error').mockImplementation(() => {})

    const res = await finalizeCardSetup('fs-mem-123', COMMUNITY_ID)

    expect(res.success).toBe(false)
    expect(refundTransaction).not.toHaveBeenCalled()
    expect(profileUpdate).not.toHaveBeenCalled()
  })

  test('refuses a card capture belonging to a different user', async () => {
    verifyTransaction.mockResolvedValue(
      ownCardCapture({ metadata: { kind: 'billing_card', community_id: COMMUNITY_ID, user_id: 'someone-else' } }),
    )
    vi.spyOn(console, 'error').mockImplementation(() => {})

    const res = await finalizeCardSetup('fs-card-999', COMMUNITY_ID)

    expect(res.success).toBe(false)
    expect(refundTransaction).not.toHaveBeenCalled()
    expect(profileUpdate).not.toHaveBeenCalled()
  })

  test('refuses a card capture started for a different community', async () => {
    verifyTransaction.mockResolvedValue(
      ownCardCapture({ metadata: { kind: 'billing_card', community_id: 'other-community', user_id: ADMIN_ID } }),
    )
    vi.spyOn(console, 'error').mockImplementation(() => {})

    expect((await finalizeCardSetup('fs-card-123', COMMUNITY_ID)).success).toBe(false)
    expect(refundTransaction).not.toHaveBeenCalled()
  })

  test('refuses a reference whose amount is not the capture amount', async () => {
    verifyTransaction.mockResolvedValue(ownCardCapture({ amount: 500_000 }))
    vi.spyOn(console, 'error').mockImplementation(() => {})

    expect((await finalizeCardSetup('fs-card-123', COMMUNITY_ID)).success).toBe(false)
    expect(refundTransaction).not.toHaveBeenCalled()
  })

  test('refuses a card that cannot be reused for recurring billing', async () => {
    verifyTransaction.mockResolvedValue(
      ownCardCapture({
        authorization: { authorization_code: 'AUTH_x', last4: '0000', brand: 'verve', reusable: false, bin: '506' },
      }),
    )

    const res = await finalizeCardSetup('fs-card-123', COMMUNITY_ID)

    expect(res.success).toBe(false)
    expect(profileUpdate).not.toHaveBeenCalled()
    expect(refundTransaction).not.toHaveBeenCalled()
  })

  test('refuses an unsuccessful charge before any binding', async () => {
    verifyTransaction.mockResolvedValue(ownCardCapture({ status: 'failed' }))

    expect((await finalizeCardSetup('fs-card-123', COMMUNITY_ID)).success).toBe(false)
    expect(profileUpdate).not.toHaveBeenCalled()
    expect(refundTransaction).not.toHaveBeenCalled()
  })
})
