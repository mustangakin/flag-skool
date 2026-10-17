import crypto from 'crypto'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { isPaystackConfigured, verifyWebhookSignature } from '../paystack'

const KEY = 'sk_test_0123456789abcdef'
const original = process.env.PAYSTACK_SECRET_KEY

function sign(body: string, key = KEY): string {
  return crypto.createHmac('sha512', key).update(body).digest('hex')
}

beforeEach(() => {
  process.env.PAYSTACK_SECRET_KEY = KEY
})

afterEach(() => {
  if (original === undefined) delete process.env.PAYSTACK_SECRET_KEY
  else process.env.PAYSTACK_SECRET_KEY = original
})

describe('verifyWebhookSignature', () => {
  const body = JSON.stringify({ event: 'charge.success', data: { reference: 'fs-mem-1', amount: 3500000 } })

  test('accepts a body signed with the secret key', () => {
    expect(verifyWebhookSignature(body, sign(body))).toBe(true)
  })

  test('rejects a tampered body', () => {
    // The attack this guards: raise the amount after Paystack signed it.
    const signature = sign(body)
    const tampered = body.replace('3500000', '100')
    expect(verifyWebhookSignature(tampered, signature)).toBe(false)
  })

  test('rejects a signature made with a different key', () => {
    expect(verifyWebhookSignature(body, sign(body, 'sk_test_someoneelse'))).toBe(false)
  })

  test('rejects a missing signature header', () => {
    expect(verifyWebhookSignature(body, null)).toBe(false)
  })

  test('rejects a signature of the wrong length without throwing', () => {
    // timingSafeEqual throws on length mismatch, so the length check must come first.
    expect(() => verifyWebhookSignature(body, 'abc123')).not.toThrow()
    expect(verifyWebhookSignature(body, 'abc123')).toBe(false)
    expect(verifyWebhookSignature(body, '')).toBe(false)
  })

  test('is sensitive to the exact raw body, not the parsed object', () => {
    // Re-serializing JSON reorders/reformats and breaks the hash, which is why
    // the route must hash request.text() before JSON.parse.
    const signature = sign(body)
    const reserialized = JSON.stringify(JSON.parse(body) as unknown, null, 2)
    expect(verifyWebhookSignature(reserialized, signature)).toBe(false)
  })
})

describe('isPaystackConfigured', () => {
  test('true for a real-looking key', () => {
    process.env.PAYSTACK_SECRET_KEY = 'sk_live_abc'
    expect(isPaystackConfigured()).toBe(true)
    process.env.PAYSTACK_SECRET_KEY = 'sk_test_abc'
    expect(isPaystackConfigured()).toBe(true)
  })

  test('false for a placeholder or missing key, so money features degrade instead of throwing', () => {
    process.env.PAYSTACK_SECRET_KEY = 'sk_test_placeholder'
    expect(isPaystackConfigured()).toBe(false)
    process.env.PAYSTACK_SECRET_KEY = ''
    expect(isPaystackConfigured()).toBe(false)
    delete process.env.PAYSTACK_SECRET_KEY
    expect(isPaystackConfigured()).toBe(false)
  })

  test('false for a key that is not a secret key', () => {
    process.env.PAYSTACK_SECRET_KEY = 'pk_test_abc'
    expect(isPaystackConfigured()).toBe(false)
  })
})
