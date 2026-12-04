import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { isCommunitySlugSegment } from '@/lib/community-slugs'
import { isOnboardingExempt, needsOnboarding, ONBOARDING_PATH } from '@/lib/onboarding'

/** Explicit-auth non-community routes (community member pages gate themselves in-layout). */
const PROTECTED_PATHS = ['/dashboard', '/learn', '/settings', '/u', '/chat', '/admin', '/platform']

const COMMUNITY_SLUG_HEADER = 'x-community-slug'

export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname
  const firstSegment = path.split('/')[1] ?? ''

  // Resolve a community slug from the root segment and pass it downstream.
  const requestHeaders = new Headers(request.headers)
  const isCommunityPath = isCommunitySlugSegment(firstSegment)
  if (isCommunityPath) {
    requestHeaders.set(COMMUNITY_SLUG_HEADER, firstSegment)
  } else {
    requestHeaders.delete(COMMUNITY_SLUG_HEADER)
  }

  let supabaseResponse = NextResponse.next({ request: { headers: requestHeaders } })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value, options }) => {
            if (options.maxAge === 0) request.cookies.delete(name)
            else request.cookies.set(name, value)
          })
          // Sync the forwarded cookie header so downstream Server Components in
          // this same request read the freshly rotated cookies, not the stale
          // pre-refresh snapshot captured above.
          requestHeaders.set('cookie', request.cookies.toString())
          const previousCookies = supabaseResponse.cookies.getAll()
          const previousHeaders = new Headers(supabaseResponse.headers)
          supabaseResponse = NextResponse.next({ request: { headers: requestHeaders } })
          previousCookies.forEach((cookie) => supabaseResponse.cookies.set(cookie))
          for (const name of ['cache-control', 'expires', 'pragma']) {
            const value = previousHeaders.get(name)
            if (value) supabaseResponse.headers.set(name, value)
          }
          Object.entries(headers).forEach(([name, value]) => supabaseResponse.headers.set(name, value))
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          )
        },
      },
    },
  )

  // Refresh session — MUST call getUser() not getSession() for security.
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()

  // A revoked/previously consumed refresh token cannot recover. Remove every
  // chunk for this project's session from both the browser and the forwarded
  // request, so Server Components don't retry the same rejected token.
  if (error?.code === 'refresh_token_not_found' || error?.code === 'refresh_token_already_used') {
    const storageKey = `sb-${new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).hostname.split('.')[0]}-auth-token`
    const cookieNames = new Set([
      storageKey,
      ...request.cookies.getAll().map(({ name }) => name),
      ...supabaseResponse.cookies.getAll().map(({ name }) => name),
    ])
    for (const name of cookieNames) {
      if (name !== storageKey && !name.startsWith(`${storageKey}.`)) continue
      request.cookies.delete(name)
      supabaseResponse.cookies.set(name, '', { path: '/', maxAge: 0 })
    }
    requestHeaders.set('cookie', request.cookies.toString())
    const clearedResponse = NextResponse.next({ request: { headers: requestHeaders } })
    supabaseResponse.cookies.getAll().forEach((cookie) => clearedResponse.cookies.set(cookie))
    clearedResponse.headers.set('Cache-Control', 'private, no-store')
    supabaseResponse = clearedResponse
  }

  // New accounts must finish their profile (at least one social link) before
  // using the app. Only page loads are redirected: Server Action POSTs (sign
  // out, avatar upload) must still reach the page they were posted to.
  if (user && needsOnboarding(user.user_metadata) && request.method === 'GET' && !isOnboardingExempt(path)) {
    const onboardingUrl = new URL(ONBOARDING_PATH, request.url)
    onboardingUrl.searchParams.set('next', path + request.nextUrl.search)
    const onboardingResponse = NextResponse.redirect(onboardingUrl)
    supabaseResponse.cookies.getAll().forEach((cookie) => onboardingResponse.cookies.set(cookie))
    return onboardingResponse
  }

  if (PROTECTED_PATHS.some((p) => path.startsWith(p)) && !user) {
    const redirectUrl = new URL('/login', request.url)
    // Keep the query string: OAuth consent links carry their authorization id in it.
    redirectUrl.searchParams.set('redirectTo', path + request.nextUrl.search)
    // Carry over any auth cookies that getUser() rotated/cleared onto the
    // redirect response — otherwise the browser keeps a stale (single-use)
    // refresh token and stays wedged in a logged-out loop.
    const redirectResponse = NextResponse.redirect(redirectUrl)
    supabaseResponse.cookies.getAll().forEach((cookie) => redirectResponse.cookies.set(cookie))
    return redirectResponse
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    // Run on everything except Next internals and static files.
    '/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|llms.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
}
