'use server'

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { loginSchema, signupSchema } from '@/lib/validations/auth'

type AuthState = {
  error?: Record<string, string[]>
} | null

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

  redirect('/dashboard')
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
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { full_name: parsed.data.full_name },
    },
  })

  if (error) {
    return { error: { form: [error.message] } }
  }

  // When Supabase email confirmation is enabled the session is null until the
  // user clicks the confirmation link. Redirecting to /dashboard without a
  // session would confuse middleware and leave a profile-less auth user.
  if (!data.session) {
    return { error: { form: ['Account created! Check your email to confirm your account before signing in.'] } }
  }

  // Auto-create profile record for new users.
  // A Postgres trigger (see prisma/migrations/) is the primary mechanism;
  // this upsert is a fallback in case the trigger is not yet deployed.
  if (data.user) {
    const { error: profileError } = await supabase.from('profiles').upsert({
      id: data.user.id,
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

  redirect('/dashboard')
}

export async function logout(): Promise<void> {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/login')
}
