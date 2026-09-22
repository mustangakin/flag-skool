'use server'

import { redirect } from 'next/navigation'
import { createClient as createStatelessClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { authConfirmUrl } from '@/lib/app-url'
import { isRecentRecovery } from '@/lib/password-recovery'
import {
  changePasswordSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from '@/lib/validations/auth'

export type PasswordFormState = {
  error?: Record<string, string[]>
  success?: boolean
} | null

const RATE_LIMITED = 'Too many attempts. Wait a few minutes and try again.'

function isRateLimited(error: { status?: number; message: string }): boolean {
  return error.status === 429 || /rate limit|too many/i.test(error.message)
}

/**
 * Checks a password without touching the signed-in session: a throwaway client
 * with no storage, so the browser's auth cookies are never rotated or replaced.
 */
async function isCurrentPassword(email: string, password: string): Promise<boolean | 'rate-limited'> {
  const probe = createStatelessClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  )
  const { error } = await probe.auth.signInWithPassword({ email, password })
  if (!error) {
    await probe.auth.signOut({ scope: 'local' })
    return true
  }
  return isRateLimited(error) ? 'rate-limited' : false
}

export async function changePassword(
  _prev: PasswordFormState,
  formData: FormData,
): Promise<PasswordFormState> {
  const parsed = changePasswordSchema.safeParse({
    current_password: formData.get('current_password'),
    password: formData.get('password'),
    confirm_password: formData.get('confirm_password'),
  })
  if (!parsed.success) {
    return { error: parsed.error.flatten().fieldErrors as Record<string, string[]> }
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user?.email) return { error: { form: ['Your session has ended. Sign in again.'] } }

  const verified = await isCurrentPassword(user.email, parsed.data.current_password)
  if (verified === 'rate-limited') return { error: { form: [RATE_LIMITED] } }
  if (!verified) return { error: { current_password: ['That is not your current password'] } }

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password })
  if (error) {
    console.error('[changePassword] updateUser failed', error.message)
    return { error: { form: [error.message] } }
  }
  return { success: true }
}

export async function requestPasswordReset(
  _prev: PasswordFormState,
  formData: FormData,
): Promise<PasswordFormState> {
  const parsed = forgotPasswordSchema.safeParse({ email: formData.get('email') })
  if (!parsed.success) {
    return { error: parsed.error.flatten().fieldErrors as Record<string, string[]> }
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: authConfirmUrl('/reset-password'),
  })
  if (error) {
    if (isRateLimited(error)) return { error: { form: [RATE_LIMITED] } }
    console.error('[requestPasswordReset] failed', error.message)
    return { error: { form: ['We could not send the email right now. Try again in a few minutes.'] } }
  }
  // Same answer whether or not the account exists, so the form can't be used to
  // find out who has an account.
  return { success: true }
}

export async function resetPassword(
  _prev: PasswordFormState,
  formData: FormData,
): Promise<PasswordFormState> {
  const parsed = resetPasswordSchema.safeParse({
    password: formData.get('password'),
    confirm_password: formData.get('confirm_password'),
  })
  if (!parsed.success) {
    return { error: parsed.error.flatten().fieldErrors as Record<string, string[]> }
  }

  const supabase = await createClient()
  // Only a session opened from a reset email may skip the current-password check;
  // everyone else changes it in Settings.
  const { data } = await supabase.auth.getClaims()
  if (!isRecentRecovery(data?.claims.amr)) {
    return { error: { form: ['This reset link has expired. Request a new one.'] } }
  }

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password })
  if (error) {
    console.error('[resetPassword] updateUser failed', error.message)
    return { error: { form: [error.message] } }
  }
  redirect('/settings/account?password=reset')
}
