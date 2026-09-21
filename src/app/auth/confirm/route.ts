import { redirect } from 'next/navigation'
import type { NextRequest } from 'next/server'
import type { EmailOtpType } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { safeRedirectPath } from '@/lib/safe-redirect'

const OTP_TYPES: readonly EmailOtpType[] = ['signup', 'invite', 'magiclink', 'recovery', 'email_change', 'email']

/**
 * Landing point for links in Supabase auth emails (password reset, email
 * confirmation). Turns the link's one-time code into a session cookie, then
 * sends the user on to `next`.
 *
 * Handles both link styles: the default template (`?code=`, PKCE) and a custom
 * template that passes `?token_hash=&type=` straight through.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const next = safeRedirectPath(params.get('next'))
  const code = params.get('code')
  const tokenHash = params.get('token_hash')
  const type = params.get('type') as EmailOtpType | null

  const supabase = await createClient()
  let failed = true
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    failed = Boolean(error)
    if (error) console.error('[auth/confirm] code exchange failed', error.message)
  } else if (tokenHash && type && OTP_TYPES.includes(type)) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash })
    failed = Boolean(error)
    if (error) console.error('[auth/confirm] verifyOtp failed', error.message)
  }

  if (!failed) redirect(next)
  redirect(next === '/reset-password' ? '/forgot-password?expired=1' : '/login?error=link-expired')
}
