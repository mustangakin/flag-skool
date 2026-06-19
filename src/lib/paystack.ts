import 'server-only'
import crypto from 'crypto'

const PAYSTACK_BASE = 'https://api.paystack.co'

function getSecretKey(): string {
  const key = process.env.PAYSTACK_SECRET_KEY
  if (!key) throw new Error('PAYSTACK_SECRET_KEY is not configured')
  return key
}

export function verifyWebhookSignature(rawBody: string, signature: string | null): boolean {
  if (!signature) return false
  const hash = crypto
    .createHmac('sha512', getSecretKey())
    .update(rawBody)
    .digest('hex')
  // Use timing-safe comparison to prevent timing-oracle attacks.
  if (hash.length !== signature.length) return false
  return crypto.timingSafeEqual(Buffer.from(hash), Buffer.from(signature))
}

export interface InitializeTransactionInput {
  email: string
  amount: number
  reference: string
  callback_url: string
  metadata?: Record<string, unknown>
}

export interface InitializeTransactionResult {
  authorization_url: string
  access_code: string
  reference: string
}

export async function initializeTransaction(
  input: InitializeTransactionInput,
): Promise<InitializeTransactionResult> {
  const res = await fetch(`${PAYSTACK_BASE}/transaction/initialize`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${getSecretKey()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(input),
  })

  const json = await res.json()

  if (!res.ok || !json.status) {
    throw new Error(json.message ?? 'Paystack initialization failed')
  }

  return json.data as InitializeTransactionResult
}

export interface VerifyTransactionResult {
  id: number
  reference: string
  status: string
  amount: number
  channel: string
  paid_at: string
  metadata: Record<string, unknown>
  customer: { email: string; id: number }
}

export async function verifyTransaction(reference: string): Promise<VerifyTransactionResult> {
  const res = await fetch(`${PAYSTACK_BASE}/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${getSecretKey()}` },
  })

  const json = await res.json()

  if (!res.ok || !json.status) {
    throw new Error(json.message ?? 'Paystack verification failed')
  }

  return json.data as VerifyTransactionResult
}
