import 'server-only'
import crypto from 'crypto'
import type { PlanId, PlanInterval } from '@/lib/plans'

const PAYSTACK_BASE = 'https://api.paystack.co'

function getSecretKey(): string {
  const key = process.env.PAYSTACK_SECRET_KEY
  if (!key) throw new Error('PAYSTACK_SECRET_KEY is not configured')
  return key
}

/**
 * Whether real Paystack credentials are present (not the dev placeholders).
 * Money features guard on this so placeholder keys degrade gracefully instead
 * of throwing.
 */
export function isPaystackConfigured(): boolean {
  const key = process.env.PAYSTACK_SECRET_KEY ?? ''
  return key.startsWith('sk_') && !/placeholder/i.test(key)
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

type PaystackEnvelope<T> = { status: boolean; message: string; data: T }

/** Shared authenticated request to the Paystack API. Throws on a non-OK envelope. */
async function paystackRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${PAYSTACK_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${getSecretKey()}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  })

  const json = (await res.json().catch(() => null)) as PaystackEnvelope<T> | null
  if (!res.ok || !json?.status) {
    throw new Error(json?.message ?? `Paystack request failed (${res.status})`)
  }
  return json.data
}

// ---------------------------------------------------------------------------
// Transactions
// ---------------------------------------------------------------------------

export interface InitializeTransactionInput {
  email: string
  amount: number
  reference: string
  callback_url: string
  metadata?: Record<string, unknown>
  /** Owner subaccount for split payments (platform keeps the subaccount's percentage_charge). */
  subaccount?: string
  /** Who bears Paystack's processing fee on a split transaction. */
  bearer?: 'account' | 'subaccount'
  /** Flat platform charge in kobo (alternative to a percentage subaccount split). */
  transaction_charge?: number
  /** Paystack plan code — turns the transaction into a subscription's first charge. */
  plan?: string
  /** Restrict channels (e.g. ['card'] to capture a reusable card authorization). */
  channels?: string[]
}

export interface InitializeTransactionResult {
  authorization_url: string
  access_code: string
  reference: string
}

export async function initializeTransaction(
  input: InitializeTransactionInput,
): Promise<InitializeTransactionResult> {
  return paystackRequest<InitializeTransactionResult>('/transaction/initialize', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export interface PaystackAuthorization {
  authorization_code: string
  bin: string
  last4: string
  brand: string
  reusable: boolean
}

export interface VerifyTransactionResult {
  id: number
  reference: string
  status: string
  amount: number
  channel: string
  paid_at: string
  metadata: Record<string, unknown>
  customer: { email: string; id: number; customer_code: string }
  authorization?: PaystackAuthorization
  plan?: string | null
  /** Paystack's processing fee for this charge, in kobo. */
  fees?: number | null
}

export async function verifyTransaction(reference: string): Promise<VerifyTransactionResult> {
  return paystackRequest<VerifyTransactionResult>(
    `/transaction/verify/${encodeURIComponent(reference)}`,
  )
}

// ---------------------------------------------------------------------------
// Banks & account resolution (payout onboarding)
// ---------------------------------------------------------------------------

export interface PaystackBank {
  name: string
  slug: string
  code: string
  currency: string
}

export async function listBanks(): Promise<PaystackBank[]> {
  return paystackRequest<PaystackBank[]>('/bank?currency=NGN&country=nigeria&perPage=100')
}

export interface ResolvedAccount {
  account_number: string
  account_name: string
}

export async function resolveAccountNumber(
  accountNumber: string,
  bankCode: string,
): Promise<ResolvedAccount> {
  const qs = new URLSearchParams({ account_number: accountNumber, bank_code: bankCode })
  return paystackRequest<ResolvedAccount>(`/bank/resolve?${qs.toString()}`)
}

// ---------------------------------------------------------------------------
// Transfers (collect-then-disburse owner payouts)
// ---------------------------------------------------------------------------

export interface TransferRecipientResult {
  recipient_code: string
  name: string
  details: { account_number: string; account_name: string | null; bank_code: string; bank_name: string }
}

/** Register an owner's bank account as a transfer recipient (NUBAN, NGN). */
export async function createTransferRecipient(input: {
  name: string
  account_number: string
  bank_code: string
}): Promise<TransferRecipientResult> {
  return paystackRequest<TransferRecipientResult>('/transferrecipient', {
    method: 'POST',
    body: JSON.stringify({ type: 'nuban', currency: 'NGN', ...input }),
  })
}

export interface TransferResult {
  transfer_code: string
  reference: string
  amount: number
  /** 'success' | 'pending' | 'otp' | 'failed' | ... — final state arrives via webhook. */
  status: string
}

/**
 * Send money from the platform's Paystack balance to a recipient. `reference`
 * is our idempotency key: Paystack rejects a duplicate reference, so a retried
 * request can never pay twice. Requires transfer OTP to be DISABLED on the
 * Paystack account (Settings → Preferences), otherwise status comes back 'otp'.
 */
export async function initiateTransfer(input: {
  amount: number
  recipient: string
  reference: string
  reason: string
}): Promise<TransferResult> {
  return paystackRequest<TransferResult>('/transfer', {
    method: 'POST',
    body: JSON.stringify({ source: 'balance', ...input }),
  })
}

/** The platform's Paystack balance(s), in kobo. */
export async function getPaystackBalance(): Promise<{ currency: string; balance: number }[]> {
  return paystackRequest<{ currency: string; balance: number }[]>('/balance')
}

// ---------------------------------------------------------------------------
// Subaccounts (LEGACY split payments — no longer used for new payments)
// ---------------------------------------------------------------------------

export interface CreateSubaccountInput {
  business_name: string
  settlement_bank: string // bank code
  account_number: string
  /** Percentage the PLATFORM (main account) keeps from each transaction. */
  percentage_charge: number
  primary_contact_email?: string
}

export interface SubaccountResult {
  subaccount_code: string
  business_name: string
  account_number: string
  percentage_charge: number
  settlement_bank: string
}

export async function createSubaccount(input: CreateSubaccountInput): Promise<SubaccountResult> {
  return paystackRequest<SubaccountResult>('/subaccount', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export async function updateSubaccount(
  code: string,
  updates: Partial<CreateSubaccountInput>,
): Promise<SubaccountResult> {
  return paystackRequest<SubaccountResult>(`/subaccount/${encodeURIComponent(code)}`, {
    method: 'PUT',
    body: JSON.stringify(updates),
  })
}

// ---------------------------------------------------------------------------
// Subscriptions (owner → platform plan billing)
// ---------------------------------------------------------------------------

/** Env var holding the Paystack plan code for each platform plan + interval. */
const PLAN_CODE_ENV: Record<PlanId, Record<PlanInterval, string>> = {
  basic: { monthly: 'PAYSTACK_PLAN_BASIC_MONTHLY', yearly: 'PAYSTACK_PLAN_BASIC_YEARLY' },
  pro: { monthly: 'PAYSTACK_PLAN_PRO_MONTHLY', yearly: 'PAYSTACK_PLAN_PRO_YEARLY' },
}

/** The Paystack plan code for a platform plan + interval (from env), or null if unset. */
export function subscriptionPlanCode(planId: PlanId, interval: PlanInterval): string | null {
  return process.env[PLAN_CODE_ENV[planId][interval]] ?? null
}

export interface CreateSubscriptionInput {
  customer: string // customer code or email
  plan: string // plan code
  authorization?: string // card authorization code
  start_date?: string // ISO — defer the first charge (trial)
}

export interface SubscriptionResult {
  subscription_code: string
  email_token: string
  status: string
}

export async function createSubscription(
  input: CreateSubscriptionInput,
): Promise<SubscriptionResult> {
  return paystackRequest<SubscriptionResult>('/subscription', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export interface SubscriptionDetails {
  subscription_code: string
  email_token: string
  status: string
  next_payment_date: string | null
  amount: number
}

export async function getSubscription(code: string): Promise<SubscriptionDetails> {
  return paystackRequest<SubscriptionDetails>(`/subscription/${encodeURIComponent(code)}`)
}

/** Cancel a subscription. `token` is the email_token returned when it was created. */
export async function disableSubscription(input: { code: string; token: string }): Promise<void> {
  await paystackRequest('/subscription/disable', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

/** Refund a transaction (used to reverse the small card-capture verification charge). */
export async function refundTransaction(reference: string, amountKobo?: number): Promise<void> {
  await paystackRequest('/refund', {
    method: 'POST',
    body: JSON.stringify({ transaction: reference, ...(amountKobo ? { amount: amountKobo } : {}) }),
  })
}
