import { beforeEach, describe, expect, test, vi } from 'vitest'

const communityUpdate = vi.fn()
let community: Record<string, unknown>

function baseCommunity(overrides: Record<string, unknown> = {}) {
  return {
    id: 'comm-1',
    slug: 'flag-skool-hub',
    plan: 'pro',
    price_kobo: 0,
    pricing_type: 'free',
    paystack_subaccount_code: null,
    ...overrides,
  }
}

vi.mock('@/lib/guards', () => ({
  requireCommunityAdmin: () =>
    Promise.resolve({ ok: true, value: { userId: 'admin-1', role: 'owner', community } }),
}))

vi.mock('@/lib/prisma', () => ({
  prisma: {
    community: {
      update: (...a: unknown[]) => communityUpdate(...a),
      findFirst: vi.fn().mockResolvedValue(null),
    },
  },
}))

vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: vi.fn() }))
vi.mock('@/lib/image-upload', () => ({ optimizeImageUpload: vi.fn() }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

const { updateCommunitySettings } = await import('../community-settings')

beforeEach(() => {
  vi.clearAllMocks()
  communityUpdate.mockResolvedValue({})
  community = baseCommunity()
})

describe('updateCommunitySettings — paid pricing needs a payout bank', () => {
  test('rejects a paid price when no payout bank is connected', async () => {
    const res = await updateCommunitySettings({ pricingType: 'onetime', priceKobo: 10_000 })

    expect(res).toEqual({ success: false, error: expect.stringContaining('Connect a payout bank first') })
    expect(communityUpdate).not.toHaveBeenCalled()
  })

  test('saves a paid price once a payout bank is connected', async () => {
    community = baseCommunity({ paystack_subaccount_code: 'ACCT_abc' })

    const res = await updateCommunitySettings({ pricingType: 'onetime', priceKobo: 10_000 })

    expect(res).toEqual({ success: true })
    expect(communityUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ price_kobo: 10_000 }) }),
    )
  })

  test('always allows going free without a payout bank', async () => {
    community = baseCommunity({ price_kobo: 10_000, pricing_type: 'onetime' })

    const res = await updateCommunitySettings({ pricingType: 'free', priceKobo: 0 })

    expect(res).toEqual({ success: true })
  })

  test('saves unrelated settings on an already-paid community without a bank', async () => {
    // A community priced before the gate existed must not get stuck on every save.
    community = baseCommunity({ price_kobo: 10_000, pricing_type: 'onetime' })

    const res = await updateCommunitySettings({ name: 'Flag Skool Hub' })

    expect(res).toEqual({ success: true })
  })
})
