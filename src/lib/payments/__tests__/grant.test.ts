import { beforeEach, describe, expect, test, vi } from 'vitest'

const paymentUpdateMany = vi.fn()
const membershipUpsert = vi.fn()
const enrollmentUpsert = vi.fn()

/** Mimics prisma.$transaction(fn) by handing the callback the same mock client. */
const tx = {
  payment: { updateMany: (...a: unknown[]) => paymentUpdateMany(...a) },
  membership: { upsert: (...a: unknown[]) => membershipUpsert(...a) },
  enrollment: { upsert: (...a: unknown[]) => enrollmentUpsert(...a) },
}

vi.mock('@/lib/prisma', () => ({
  prisma: { $transaction: (fn: (c: typeof tx) => Promise<void>) => fn(tx) },
}))

const { grantAccessForPayment } = await import('../grant')

const MEMBERSHIP_PAYMENT = {
  id: 'pay-1',
  user_id: 'user-1',
  community_id: 'comm-1',
  course_id: null,
  kind: 'membership',
  amount_kobo: 3_500_000,
  channel: null,
  paid_at: null,
} as never

const COURSE_PAYMENT = {
  id: 'pay-2',
  user_id: 'user-1',
  community_id: null,
  course_id: 'course-1',
  kind: 'course',
  amount_kobo: 7_000_000,
  channel: null,
  paid_at: null,
} as never

beforeEach(() => {
  vi.clearAllMocks()
  // Default: the payment was pending and this call settles it.
  paymentUpdateMany.mockResolvedValue({ count: 1 })
})

describe('grantAccessForPayment', () => {
  test('a membership payment activates the membership', async () => {
    await grantAccessForPayment(MEMBERSHIP_PAYMENT, { channel: 'card' })

    expect(membershipUpsert).toHaveBeenCalledOnce()
    expect(enrollmentUpsert).not.toHaveBeenCalled()

    const arg = membershipUpsert.mock.calls[0][0] as {
      create: { status: string; community_id: string }
      update: { status: string }
    }
    expect(arg.create.status).toBe('active')
    expect(arg.create.community_id).toBe('comm-1')
    expect(arg.update.status).toBe('active')
  })

  test('a course payment enrols instead', async () => {
    await grantAccessForPayment(COURSE_PAYMENT, { channel: 'bank' })

    expect(enrollmentUpsert).toHaveBeenCalledOnce()
    expect(membershipUpsert).not.toHaveBeenCalled()
  })

  test('only moves a payment that is not already successful', async () => {
    // This is what makes the webhook and the confirm action safe to race: the
    // second writer cannot overwrite paid_at or the channel of the first.
    await grantAccessForPayment(MEMBERSHIP_PAYMENT, { channel: 'card' })

    const where = paymentUpdateMany.mock.calls[0][0] as { where: { paystack_status: unknown } }
    expect(where.where.paystack_status).toEqual({ not: 'success' })
  })

  test('the second caller of a race is a no-op, not a redundant grant', async () => {
    // The webhook and confirmPayment can both arrive. Whichever settles the
    // payment first grants; the loser's updateMany matches no row.
    await grantAccessForPayment(MEMBERSHIP_PAYMENT, { channel: 'card' })
    expect(membershipUpsert).toHaveBeenCalledOnce()

    paymentUpdateMany.mockResolvedValue({ count: 0 })
    await grantAccessForPayment(MEMBERSHIP_PAYMENT, { channel: 'card' })
    expect(membershipUpsert).toHaveBeenCalledOnce()
  })

  test('replaying an old reference cannot resurrect cancelled access', async () => {
    // A member who left calls confirmPayment with their original reference. The
    // payment is already 'success', so nothing is re-activated.
    paymentUpdateMany.mockResolvedValue({ count: 0 })

    await grantAccessForPayment(MEMBERSHIP_PAYMENT, { channel: 'card' })

    expect(membershipUpsert).not.toHaveBeenCalled()
    expect(enrollmentUpsert).not.toHaveBeenCalled()
  })

  test('a settled course payment does not re-enrol after a refund', async () => {
    paymentUpdateMany.mockResolvedValue({ count: 0 })

    await grantAccessForPayment(COURSE_PAYMENT, { channel: 'card' })

    expect(enrollmentUpsert).not.toHaveBeenCalled()
  })

  test('defaults paid_at when the caller has no timestamp', async () => {
    await grantAccessForPayment(MEMBERSHIP_PAYMENT)

    const arg = paymentUpdateMany.mock.calls[0][0] as { data: { paid_at: Date } }
    expect(arg.data.paid_at).toBeInstanceOf(Date)
  })

  test('a membership payment with no community falls through without granting', async () => {
    await grantAccessForPayment({ ...(MEMBERSHIP_PAYMENT as object), community_id: null } as never)

    expect(membershipUpsert).not.toHaveBeenCalled()
    expect(enrollmentUpsert).not.toHaveBeenCalled()
  })
})
