import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { ensureProfile } from '@/lib/profile'
import { safeRedirectPath } from '@/lib/safe-redirect'
import { PROFILE_INCOMPLETE_KEY } from '@/lib/onboarding'

/** An OAuth user created this recently is signing in for the first time. */
const NEW_ACCOUNT_WINDOW_MS = 10 * 60 * 1000

function metadataString(metadata: Record<string, unknown>, key: string): string | undefined {
  const value = metadata[key]
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

/**
 * Where Google (via Supabase OAuth) returns the user. Swaps the one-time `code`
 * for a session cookie, makes sure a profile row exists, then continues to
 * `next`. `next` must be a local path: anything else falls back to Discover, so
 * this route cannot be used as an open redirect.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const code = params.get('code')
  const next = safeRedirectPath(params.get('next'))

  // Behind Vercel or another proxy, request.url can carry the internal host.
  // Prefer the host the browser actually used.
  const forwardedHost = request.headers.get('x-forwarded-host')
  const forwardedProto = request.headers.get('x-forwarded-proto') ?? 'https'
  const origin =
    process.env.NODE_ENV !== 'development' && forwardedHost
      ? `${forwardedProto}://${forwardedHost}`
      : request.nextUrl.origin

  if (!code) {
    // The provider reports a denied consent or misconfiguration as ?error=.
    const reason = params.get('error') ?? 'missing_code'
    console.error('[auth/callback] no code', reason, params.get('error_description') ?? '')
    return NextResponse.redirect(`${origin}/auth/error`)
  }

  const supabase = await createClient()
  const { data, error } = await supabase.auth.exchangeCodeForSession(code)
  if (error || !data.user) {
    console.error('[auth/callback] code exchange failed', error?.message ?? 'no user')
    return NextResponse.redirect(`${origin}/auth/error`)
  }

  // Same self-heal as password login: the handle_new_user trigger creates the
  // row, but only the app assigns a handle. Provider data fills gaps only.
  const metadata = data.user.user_metadata as Record<string, unknown>
  const profile = await ensureProfile(
    data.user.id,
    metadataString(metadata, 'full_name') ?? metadataString(metadata, 'name'),
    { avatarUrl: metadataString(metadata, 'avatar_url') ?? metadataString(metadata, 'picture'), fillOnly: true },
  )
  if (!profile.ok) console.error('[auth/callback] ensureProfile failed', profile.error)

  // A brand-new Google account goes through profile onboarding, like an email
  // signup (middleware sends it to /settings/profile). Only flag accounts that
  // have never had the key, so finishing onboarding is never undone.
  const isNewAccount = Date.now() - new Date(data.user.created_at).getTime() < NEW_ACCOUNT_WINDOW_MS
  if (isNewAccount && !(PROFILE_INCOMPLETE_KEY in metadata)) {
    const { error: flagError } = await supabase.auth.updateUser({ data: { [PROFILE_INCOMPLETE_KEY]: true } })
    if (flagError) console.error('[auth/callback] could not flag onboarding', flagError.message)
  }

  return NextResponse.redirect(`${origin}${next}`)
}
