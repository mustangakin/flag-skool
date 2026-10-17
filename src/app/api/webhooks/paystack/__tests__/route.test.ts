import crypto from 'crypto'
import { beforeEach, describe, expect, test, vi } from 'vitest'

const KEY = 'sk_test_webhookroute'
process.env.PAYSTACK_SECRET_KEY = KEY

const paymentFindUnique = vi.fn()
const paymentUpsert = vi.fn()
const communityFindFirst = vi.fn()
const communityUpdateMany = vi.fn()
const grantAccessForPayment = vi.fn()

vi.mock('@/lib/prisma', () => ({
  prisma: {
    payment: {
      findUnique: (...a: unknown[]) => paymentFindUnique(...a),
      upsert: (...a: unknown[]) => paymentUpsert(...a),
    },
    community: {
      findFirst: (...a: unknown[]) => communityFindFirst(...a),
      updateMany: (...a: unknown[]) => communityUpdateMany(...a),
    },
  },
}))

vi.mock('@/lib/payments/grant', () => ({
  grantAccessForPayment: (...a: unknown[]) => grantAccessForPayment(...a),
}))

const { POST } = await import('../route')

function post(payload: unknown, opts: { signature?: string | null; raw?: string } = {}) {
  const body = opts.raw ?? JSON.stringify(payload)
  const signature =
    opts.signature === undefined ? crypto.createHmac('sha512', KEY).update(body).digest('hex') : opts.signature
  return POST(
    new Request('https://flagskool.com/api/webhooks/paystack', {
      method: 'POST',
      body,
      headers: signature ? { 'x-paystack-signature': signature } : {},
    }),
  )
}

const MEMBERSHIP_PAYMENT = { id: 'pay-1', amount_kobo: 3_500_000, kind: 'membership' }

beforeEach(() => {
  vi.clearAllMocks()
  paymentFindUnique.mockResolvedValue(MEMBERSHIP_PAYMENT)
  communityFindFirst.mockResolvedValue({ id: 'comm-1', owner_id: 'owner-1' })
})

describe('signature gate', () => {
  test('rejects an unsigned request with 401 and touches nothing', async () => {
    const res = await post({ event: 'charge.success', data: {} }, { signature: null })

    expect(res.status).toBe(401)
    expect(grantAccessForPayment).not.toHaveBeenCalled()
  })

  test('rejects a forged signature', async () => {
    const res = await post({ event: 'charge.success', data: {} }, { signature: 'f'.repeat(128) })

    expect(res.status).toBe(401)
    expect(grantAccessForPayment).not.toHaveBeenCalled()
  })

  test('rejects a body altered after signing', async () => {
    const original = JSON.stringify({ event: 'charge.success', data: { reference: 'fs-mem-1', amount: 100 } })
    const signature = crypto.createHmac('sha512', KEY).update(original).digest('hex')
    const res = await post(null, { raw: original.replace('100', '999'), signature })

    expect(res.status).toBe(401)
  })

  test('returns 400 for a signed body that is not JSON', async () => {
    const res = await post(null, { raw: 'not json' })
    expect(res.status).toBe(400)
  })
})

describe('charge.success', () => {
  test('grants access when the amount matches the Payment row', async () => {
    const res = await post({
      event: 'charge.success',
      data: { reference: 'fs-mem-1', amount: 3_500_000, channel: 'card', paid_at: '2026-10-05T10:00:00.000Z' },
    })

    expect(res.status).toBe(200)
    expect(grantAccessForPayment).toHaveBeenCalledOnce()
  })

  test('refuses to grant on an amount mismatch', async () => {
    const res = await post({
      event: 'charge.success',
      data: { reference: 'fs-mem-1', amount: 10_000, channel: 'card' },
    })

    expect(res.status).toBe(200) // acknowledged, so Paystack stops retrying
    expect(grantAccessForPayment).not.toHaveBeenCalled()
  })

  test('ignores a charge with no matching payment and no plan (card-capture verify)', async () => {
    paymentFindUnique.mockResolvedValue(null)

    const res = await post({ event: 'charge.success', data: { reference: 'fs-card-1', amount: 10_000 } })

    expect(res.status).toBe(200)
    expect(grantAccessForPayment).not.toHaveBeenCalled()
    expect(paymentUpsert).not.toHaveBeenCalled()
  })

  test('records a subscription renewal as a subscription Payment', async () => {
    // Regression: renewals have a reference we never created, so they used to be
    // dropped and the platform had no record of revenue after month one.
    paymentFindUnique.mockResolvedValue(null)

    const res = await post({
      event: 'charge.success',
      data: {
        reference: 'renewal-ref-1',
        amount: 990_000,
        channel: 'card',
        paid_at: '2026-11-05T10:00:00.000Z',
        plan: { plan_code: 'PLN_basicmonthly' },
        subscription: { subscription_code: 'SUB_abc' },
      },
    })

    expect(res.status).toBe(200)
    expect(paymentUpsert).toHaveBeenCalledOnce()
    const arg = paymentUpsert.mock.calls[0][0] as {
      where: { paystack_reference: string }
      create: { kind: string; amount_kobo: number; community_id: string; user_id: string }
    }
    expect(arg.where.paystack_reference).toBe('renewal-ref-1')
    expect(arg.create.kind).toBe('subscription')
    expect(arg.create.amount_kobo).toBe(990_000)
    expect(arg.create.community_id).toBe('comm-1')
    expect(arg.create.user_id).toBe('owner-1')
  })

  test('skips a renewal whose subscription matches no community', async () => {
    paymentFindUnique.mockResolvedValue(null)
    communityFindFirst.mockResolvedValue(null)

    const res = await post({
      event: 'charge.success',
      data: { reference: 'renewal-x', amount: 990_000, plan: 'PLN_x', subscription: { subscription_code: 'SUB_x' } },
    })

    expect(res.status).toBe(200)
    expect(paymentUpsert).not.toHaveBeenCalled()
  })
})

describe('subscription lifecycle events', () => {
  const cases: ReadonlyArray<[string, string]> = [
    ['subscription.create', 'active'],
    ['subscription.enable', 'active'],
    ['invoice.payment_failed', 'past_due'],
    ['subscription.disable', 'canceled'],
    ['subscription.not_renew', 'canceled'],
  ]

  for (const [event, status] of cases) {
    test(`${event} sets subscription_status to ${status}`, async () => {
      const res = await post({ event, data: { subscription_code: 'SUB_abc' } })

      expect(res.status).toBe(200)
      expect(communityUpdateMany).toHaveBeenCalledWith({
        where: { subscription_ref: 'SUB_abc' },
        data: { subscription_status: status },
      })
    })
  }

  test('reads the code from a nested subscription object too', async () => {
    await post({ event: 'subscription.disable', data: { subscription: { subscription_code: 'SUB_nested' } } })

    expect(communityUpdateMany).toHaveBeenCalledWith({
      where: { subscription_ref: 'SUB_nested' },
      data: { subscription_status: 'canceled' },
    })
  })

  test('does nothing when no subscription code is present', async () => {
    await post({ event: 'subscription.disable', data: {} })
    expect(communityUpdateMany).not.toHaveBeenCalled()
  })
})

describe('resilience', () => {
  test('an unknown event is acknowledged without side effects', async () => {
    const res = await post({ event: 'customer.identification.failed', data: {} })

    expect(res.status).toBe(200)
    expect(grantAccessForPayment).not.toHaveBeenCalled()
    expect(communityUpdateMany).not.toHaveBeenCalled()
  })

  test('a database error returns 500 so Paystack retries instead of losing the grant', async () => {
    paymentFindUnique.mockRejectedValue(new Error('connection lost'))
    vi.spyOn(console, 'error').mockImplementation(() => {})

    const res = await post({ event: 'charge.success', data: { reference: 'fs-mem-1', amount: 3_500_000 } })

    expect(res.status).toBe(500)
  })
})
