import { describe, it, expect } from 'vitest'
import { paystackWebhookSchema } from '../payment'

const validPayload = {
  event: 'charge.success',
  data: {
    id: 123456,
    reference: 'fs-1234567890-abc123',
    status: 'success',
    amount: 1500000,
    channel: 'card',
    paid_at: '2024-01-15T12:00:00.000Z',
    customer: { email: 'student@example.com', id: 789 },
    metadata: { course_id: 'abc', user_id: 'def' },
  },
}

describe('paystackWebhookSchema', () => {
  it('accepts a valid charge.success payload', () => {
    const result = paystackWebhookSchema.safeParse(validPayload)
    expect(result.success).toBe(true)
  })

  it('accepts payloads with a different event type', () => {
    const result = paystackWebhookSchema.safeParse({
      ...validPayload,
      event: 'transfer.success',
    })
    expect(result.success).toBe(true)
  })

  it('rejects a missing reference', () => {
    const payload = structuredClone(validPayload)
    // @ts-expect-error intentionally invalid
    delete payload.data.reference
    const result = paystackWebhookSchema.safeParse(payload)
    expect(result.success).toBe(false)
  })

  it('rejects an empty reference string', () => {
    const result = paystackWebhookSchema.safeParse({
      ...validPayload,
      data: { ...validPayload.data, reference: '' },
    })
    expect(result.success).toBe(false)
  })

  it('rejects a negative amount', () => {
    const result = paystackWebhookSchema.safeParse({
      ...validPayload,
      data: { ...validPayload.data, amount: -100 },
    })
    expect(result.success).toBe(false)
  })

  it('rejects a zero amount', () => {
    const result = paystackWebhookSchema.safeParse({
      ...validPayload,
      data: { ...validPayload.data, amount: 0 },
    })
    expect(result.success).toBe(false)
  })

  it('rejects an invalid customer email', () => {
    const result = paystackWebhookSchema.safeParse({
      ...validPayload,
      data: {
        ...validPayload.data,
        customer: { email: 'not-an-email', id: 1 },
      },
    })
    expect(result.success).toBe(false)
  })

  it('allows optional channel field', () => {
    const { channel: _channel, ...dataWithoutChannel } = validPayload.data
    const result = paystackWebhookSchema.safeParse({
      ...validPayload,
      data: dataWithoutChannel,
    })
    expect(result.success).toBe(true)
  })

  it('allows optional metadata field', () => {
    const { metadata: _meta, ...dataWithoutMeta } = validPayload.data
    const result = paystackWebhookSchema.safeParse({
      ...validPayload,
      data: dataWithoutMeta,
    })
    expect(result.success).toBe(true)
  })

  it('rejects entirely missing data field', () => {
    const result = paystackWebhookSchema.safeParse({ event: 'charge.success' })
    expect(result.success).toBe(false)
  })
})
