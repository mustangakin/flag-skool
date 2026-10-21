import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { isCommunitySlugSegment } from '@/lib/community-slugs'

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
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          // Sync the forwarded cookie header so downstream Server Components in
          // this same request read the freshly rotated cookies, not the stale
          // pre-refresh snapshot captured above.
          requestHeaders.set('cookie', request.cookies.toString())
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
