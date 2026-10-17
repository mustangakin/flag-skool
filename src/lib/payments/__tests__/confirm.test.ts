import { beforeEach, describe, expect, test, vi } from 'vitest'

const findUnique = vi.fn()
const verifyTransaction = vi.fn()
const grantAccessForPayment = vi.fn()

vi.mock('@/lib/prisma', () => ({
  prisma: { payment: { findUnique: (...args: unknown[]) => findUnique(...args) } },
}))

vi.mock('@/lib/paystack', () => ({
  isPaystackConfigured: () => true,
  verifyTransaction: (...args: unknown[]) => verifyTransaction(...args),
}))

vi.mock('../grant', () => ({
  grantAccessForPayment: (...args: unknown[]) => grantAccessForPayment(...args),
}))

const { confirmPaymentByReference } = await import('../confirm')

const PAYMENT = {
  id: 'pay-1',
  user_id: 'user-1',
  community_id: 'comm-1',
  course_id: null,
  kind: 'membership',
  amount_kobo: 3_500_000,
  paystack_reference: 'fs-mem-123',
  paystack_status: 'pending',
  channel: null,
  paid_at: null,
}

function paystackSays(overrides: Record<string, unknown> = {}) {
  return {
    status: 'success',
    amount: 3_500_000,
    channel: 'card',
    paid_at: '2026-10-05T10:00:00.000Z',
    ...overrides,
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  findUnique.mockResolvedValue(PAYMENT)
  verifyTransaction.mockResolvedValue(paystackSays())
})

describe('confirmPaymentByReference', () => {
  test('grants access when Paystack confirms the exact amount', async () => {
    const result = await confirmPaymentByReference('fs-mem-123')

    expect(result).toEqual({
      status: 'granted',
      kind: 'membership',
      communityId: 'comm-1',
      courseId: null,
    })
    expect(grantAccessForPayment).toHaveBeenCalledOnce()
    expect(grantAccessForPayment).toHaveBeenCalledWith(PAYMENT, {
      channel: 'card',
      paidAt: new Date('2026-10-05T10:00:00.000Z'),
    })
  })

  test('rejects an underpayment rather than granting access', async () => {
    // The attack: pay ₦100 for a ₦35,000 community.
    verifyTransaction.mockResolvedValue(paystackSays({ amount: 10_000 }))

    const result = await confirmPaymentByReference('fs-mem-123')

    expect(result.status).toBe('rejected')
    expect(grantAccessForPayment).not.toHaveBeenCalled()
  })

  test('rejects a reference we never created', async () => {
    // The attack: call confirmPayment with someone else's or a made-up reference.
    findUnique.mockResolvedValue(null)

    const result = await confirmPaymentByReference('fs-mem-not-ours')

    expect(result).toEqual({ status: 'rejected', reason: 'Unknown payment reference.' })
    expect(verifyTransaction).not.toHaveBeenCalled()
    expect(grantAccessForPayment).not.toHaveBeenCalled()
  })

  test('rejects a failed or reversed charge', async () => {
    verifyTransaction.mockResolvedValue(paystackSays({ status: 'failed' }))
    expect((await confirmPaymentByReference('fs-mem-123')).status).toBe('rejected')

    verifyTransaction.mockResolvedValue(paystackSays({ status: 'reversed' }))
    expect((await confirmPaymentByReference('fs-mem-123')).status).toBe('rejected')

    expect(grantAccessForPayment).not.toHaveBeenCalled()
  })

  test('reports pending for a charge Paystack has not settled yet', async () => {
    verifyTransaction.mockResolvedValue(paystackSays({ status: 'ongoing' }))

    expect(await confirmPaymentByReference('fs-mem-123')).toEqual({ status: 'pending' })
    expect(grantAccessForPayment).not.toHaveBeenCalled()
  })

  test('reports pending when Paystack is unreachable, leaving the webhook as backstop', async () => {
    verifyTransaction.mockRejectedValue(new Error('network down'))

    expect(await confirmPaymentByReference('fs-mem-123')).toEqual({ status: 'pending' })
    expect(grantAccessForPayment).not.toHaveBeenCalled()
  })

  test('reports pending for an empty reference without hitting the database', async () => {
    expect(await confirmPaymentByReference('')).toEqual({ status: 'pending' })
    expect(findUnique).not.toHaveBeenCalled()
  })

  test('rejects a reference belonging to another user when a caller is given', async () => {
    // Stops a signed-in member probing references they did not pay for.
    const result = await confirmPaymentByReference('fs-mem-123', 'someone-else')

    expect(result.status).toBe('rejected')
    expect(verifyTransaction).not.toHaveBeenCalled()
    expect(grantAccessForPayment).not.toHaveBeenCalled()
  })

  test('accepts the reference when the caller is the payer', async () => {
    const result = await confirmPaymentByReference('fs-mem-123', 'user-1')

    expect(result.status).toBe('granted')
    expect(grantAccessForPayment).toHaveBeenCalledOnce()
  })

  test('skips the ownership check when no caller is given (redirect callback)', async () => {
    // The Paystack redirect has no guaranteed session; the grant still keys off
    // payment.user_id, so this cannot hand access to the wrong person.
    const result = await confirmPaymentByReference('fs-mem-123')

    expect(result.status).toBe('granted')
  })

  test('does not reveal whether a foreign reference exists', async () => {
    const foreign = await confirmPaymentByReference('fs-mem-123', 'someone-else')
    findUnique.mockResolvedValue(null)
    const missing = await confirmPaymentByReference('fs-mem-nope', 'someone-else')

    expect(foreign).toEqual(missing)
  })

  test('passes a course payment through with its course id', async () => {
    findUnique.mockResolvedValue({ ...PAYMENT, kind: 'course', community_id: null, course_id: 'course-9' })

    expect(await confirmPaymentByReference('fs-123')).toEqual({
      status: 'granted',
      kind: 'course',
      communityId: null,
      courseId: 'course-9',
    })
  })
})
