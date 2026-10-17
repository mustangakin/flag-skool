/**
 * Types for @paystack/inline-js, which ships no declarations of its own.
 *
 * Only the surface we actually use is declared: `resumeTransaction`, which
 * completes a transaction the server already initialized. The client-side
 * `newTransaction`/`checkout` methods are deliberately left out — they take the
 * amount and split configuration from the browser, so a member could edit the
 * price. Everything we charge is initialized server-side instead.
 */
declare module '@paystack/inline-js' {
  /** Passed to onSuccess once the customer completes payment. */
  export interface PaystackTransaction {
    reference: string
    status: string
    message?: string
    transaction?: string
    trxref?: string
  }

  export interface PaystackLoadResponse {
    id?: string
    accessCode?: string
    customer?: Record<string, unknown>
  }

  export interface ResumeTransactionCallbacks {
    /** The customer completed payment. Client-side only — never trust it to grant access. */
    onSuccess?: (transaction: PaystackTransaction) => void
    /** The customer dismissed the checkout. */
    onCancel?: () => void
    /** The checkout iframe finished loading and is visible. */
    onLoad?: (response: PaystackLoadResponse) => void
    /** The transaction could not be loaded. */
    onError?: (error: { message: string }) => void
  }

  export default class Paystack {
    /**
     * Open the checkout for an access code returned by
     * POST /transaction/initialize, without leaving the page.
     */
    resumeTransaction(accessCode: string, callbacks?: ResumeTransactionCallbacks): unknown
    cancelTransaction(id: string): void
  }
}
