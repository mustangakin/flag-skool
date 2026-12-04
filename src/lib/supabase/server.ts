import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

export async function createClient() {
  const cookieStore = await cookies()
  // Server Components cannot write response cookies. Keep this client's view
  // current anyway, so auth callbacks cannot re-read a rejected refresh token.
  const requestCookies = new Map(cookieStore.getAll().map((cookie) => [cookie.name, cookie.value]))

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return Array.from(requestCookies, ([name, value]) => ({ name, value }))
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            if (options.maxAge === 0) requestCookies.delete(name)
            else requestCookies.set(name, value)
          })
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            )
          } catch {
            // Server Component — cookie mutations are ignored here;
            // middleware handles session refresh.
          }
        },
      },
    },
  )
}
