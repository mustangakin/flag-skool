'use server'

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { loginSchema, signupSchema } from '@/lib/validations/auth'

type AuthState = {
  error?: Record<string, string[]>
} | null

/**
 * Only allow redirecting back to a local path. Rejects absolute URLs and
 * protocol-relative (`//host`) values to avoid open-redirects. Defaults to the
 * platform home (Discover) where signed-in users see their communities.
 */
function safeRedirect(value: FormDataEntryValue | null): string {
  const v = typeof value === 'string' ? value : ''
  return v.startsWith('/') && !v.startsWith('//') ? v : '/discover'
}

export async function login(
  _prevState: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const parsed = loginSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  })

  if (!parsed.success) {
    return { error: parsed.error.flatten().fieldErrors as Record<string, string[]> }
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword(parsed.data)

  if (error) {
    return { error: { form: [error.message] } }
  }

  redirect(safeRedirect(formData.get('redirectTo')))
}

export async function signup(
  _prevState: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const parsed = signupSchema.safeParse({
    full_name: formData.get('full_name'),
    email: formData.get('email'),
    password: formData.get('password'),
  })

  if (!parsed.success) {
    return { error: parsed.error.flatten().fieldErrors as Record<string, string[]> }
  }

  const supabase = await createClient()

  // For the current testing phase we create pre-confirmed accounts server-side
  // (service role) and sign the user straight in — no confirmation email, which
  // also sidesteps Supabase's email-send rate limit that was making signups
  // fail. Flip AUTH_AUTO_CONFIRM=false to restore email verification before
  // public launch.
  const autoConfirm =
    process.env.AUTH_AUTO_CONFIRM !== 'false' && Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY)

  let userId: string | null = null

  if (autoConfirm) {
    const admin = createAdminClient()
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email: parsed.data.email,
      password: parsed.data.password,
      email_confirm: true,
      user_metadata: { full_name: parsed.data.full_name },
    })
    if (createError) {
      const already = /already|exists|registered/i.test(createError.message)
      return {
        error: {
          form: [already ? 'An account with this email already exists. Sign in instead.' : createError.message],
        },
      }
    }
    userId = created.user?.id ?? null

    // Establish a session cookie on the request-scoped client (same as login).
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: parsed.data.email,
      password: parsed.data.password,
    })
    if (signInError) {
      return { error: { form: [signInError.message] } }
    }
  } else {
    // Verification path: normal signUp sends a confirmation email; the user
    // clicks it before they can sign in.
    const { data, error } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: { data: { full_name: parsed.data.full_name } },
    })
    if (error) {
      return { error: { form: [error.message] } }
    }
    if (!data.session) {
      return { error: { form: ['Account created! Check your email to confirm your account before signing in.'] } }
    }
    userId = data.user?.id ?? null
  }

  // Auto-create profile record for new users.
  // A Postgres trigger (see prisma/migrations/) is the primary mechanism;
  // this upsert is a fallback in case the trigger is not yet deployed.
  if (userId) {
    const { error: profileError } = await supabase.from('profiles').upsert({
      id: userId,
      full_name: parsed.data.full_name,
      role: 'student',
    })
    if (profileError) {
      // Profile creation failed — sign the user out so they aren't in a broken
      // half-created state, then surface the error.
      await supabase.auth.signOut()
      return { error: { form: ['Account setup failed. Please try again.'] } }
    }
  }

  redirect(safeRedirect(formData.get('redirectTo')))
}

export async function logout(): Promise<void> {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/login')
}
