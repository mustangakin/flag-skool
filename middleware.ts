import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

/** Explicit-auth non-community routes (community member pages gate themselves in-layout). */
const PROTECTED_PATHS = ['/dashboard', '/learn', '/settings', '/u', '/chat', '/admin']

/**
 * First-path-segments that are app routes, NOT community slugs. The community
 * URL model is root-path (skool.com/{group}), so anything else at the root is a
 * community — unless it's one of these (kept in sync with RESERVED_COMMUNITY_SLUGS).
 */
const NON_COMMUNITY_SEGMENTS = new Set([
  '',
  'api',
  '_next',
  'discover',
  'create',
  'settings',
  'login',
  'signup',
  'u',
  'dashboard',
  'learn',
  'admin',
  'about',
  'onboarding',
])

const COMMUNITY_SLUG_HEADER = 'x-community-slug'

export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname
  const firstSegment = path.split('/')[1] ?? ''

  // Resolve a community slug from the root segment and pass it downstream.
  const requestHeaders = new Headers(request.headers)
  const isCommunityPath =
    firstSegment !== '' && !NON_COMMUNITY_SEGMENTS.has(firstSegment) && !firstSegment.includes('.')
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
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request: { headers: requestHeaders } })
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
  } = await supabase.auth.getUser()

  if (PROTECTED_PATHS.some((p) => path.startsWith(p)) && !user) {
    const redirectUrl = new URL('/login', request.url)
    redirectUrl.searchParams.set('redirectTo', path)
    return NextResponse.redirect(redirectUrl)
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    // Run on everything except Next internals and static files.
    '/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
}
