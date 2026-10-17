'use client'

import { useCallback, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { confirmPayment } from '@/actions/payments'

/** Default confirmation: verify the reference server-side and grant access. */
async function defaultConfirm(reference: string): Promise<ConfirmOutcome> {
  const result = await confirmPayment(reference)
  if (result.status === 'granted') return { status: 'granted' }
  if (result.status === 'rejected') return { status: 'rejected', reason: result.reason }
  return { status: 'pending' }
}

/** What a caller's server action must hand back to open the checkout. */
export type CheckoutStart = { accessCode: string; reference: string } | { error: string }

/** Outcome of a server-side confirmation step. */
export type ConfirmOutcome =
  | { status: 'granted' }
  | { status: 'pending' }
  | { status: 'rejected'; reason: string }

export interface UsePaystackCheckoutOptions {
  /** Where to send the member once access is granted. Omit to just refresh. */
  redirectTo?: string
  /** Run after a confirmed, granted payment — before any redirect/refresh. */
  onGranted?: () => void
  /**
   * Server-side confirmation for this reference. Defaults to `confirmPayment`
   * (verify + grant access). Card capture passes its own, because it has to
   * store the authorization and start a subscription instead of granting access.
   */
  onConfirm?: (reference: string) => Promise<ConfirmOutcome>
}

export interface UsePaystackCheckout {
  /** Opens the Paystack modal for a started transaction. */
  open: (start: CheckoutStart) => Promise<void>
  /** True from the moment the modal is asked for until it resolves. */
  isPaying: boolean
  error: string | null
  clearError: () => void
}

/**
 * Open Paystack's InlineJS checkout for a transaction the server already
 * initialized, so the member pays in a modal instead of being redirected off
 * flagskool.com.
 *
 * Two deliberate choices here:
 *
 * - `resumeTransaction` is the only InlineJS method we use. `newTransaction` and
 *   `checkout` take the amount, subaccount and fee bearer from the browser, so a
 *   member could edit the price or the split. Those stay server-side.
 * - `onSuccess` only triggers `confirmPayment`, which re-verifies the reference
 *   with Paystack on the server. The callback itself proves nothing — it can be
 *   forged, and it never fires at all if the member closes the tab, which is why
 *   the webhook stays the source of truth.
 *
 * The SDK is imported dynamically so it stays out of the initial bundle; nobody
 * browsing a free community downloads it.
 */
export function usePaystackCheckout(options: UsePaystackCheckoutOptions = {}): UsePaystackCheckout {
  const { redirectTo, onGranted, onConfirm } = options
  const router = useRouter()
  const [isPaying, setIsPaying] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Avoids a double-charge if the button is clicked again while the modal loads.
  const inFlight = useRef(false)

  const clearError = useCallback(() => setError(null), [])

  const open = useCallback(
    async (start: CheckoutStart) => {
      if (inFlight.current) return
      if ('error' in start) {
        setError(start.error)
        return
      }

      inFlight.current = true
      setIsPaying(true)
      setError(null)

      const finish = () => {
        inFlight.current = false
        setIsPaying(false)
      }

      try {
        const { default: Paystack } = await import('@paystack/inline-js')
        const popup = new Paystack()

        popup.resumeTransaction(start.accessCode, {
          onSuccess: () => {
            // Confirm against Paystack before treating the member as paid.
            const confirm = onConfirm ?? defaultConfirm
            void confirm(start.reference)
              .then((result) => {
                if (result.status === 'granted') {
                  onGranted?.()
                  if (redirectTo) router.push(redirectTo)
                  else router.refresh()
                  return
                }
                if (result.status === 'rejected') {
                  setError(result.reason)
                  return
                }
                // Still pending: the webhook will land shortly. Refresh so the
                // page can pick the membership up once it does.
                router.refresh()
              })
              .catch(() => {
                // The charge went through; only our confirmation call failed, and
                // the webhook still grants access. Refresh rather than implying
                // the payment failed.
                router.refresh()
              })
              .finally(finish)
          },
          onCancel: () => {
            finish()
          },
          onError: (err) => {
            setError(err?.message ?? 'Payment could not be loaded. Please try again.')
            finish()
          },
        })
      } catch {
        setError('Could not load the payment window. Please check your connection and try again.')
        finish()
      }
    },
    [onConfirm, onGranted, redirectTo, router],
  )

  return { open, isPaying, error, clearError }
}
