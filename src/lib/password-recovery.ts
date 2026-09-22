import type { AMREntry } from '@supabase/supabase-js'

/** How long after opening a reset link the user may set a new password. */
export const RECOVERY_WINDOW_SECONDS = 60 * 60

/**
 * True when the session was created by a password-reset link within the window.
 * Supabase records how a session signed in (the JWT's `amr` claim, signed by the
 * Auth server), so a normal signed-in session can't pass as a reset one.
 */
export function isRecentRecovery(
  amr: AMREntry[] | string[] | undefined,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): boolean {
  if (!amr) return false
  return amr.some(
    (entry) =>
      typeof entry === 'object' &&
      entry.method === 'recovery' &&
      nowSeconds - entry.timestamp <= RECOVERY_WINDOW_SECONDS,
  )
}
