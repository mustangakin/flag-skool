// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { middleware } from '../../../middleware'

const auth = vi.hoisted(() => ({ getUser: vi.fn(), options: null as any }))
vi.mock('@supabase/ssr', () => ({
  createServerClient: vi.fn((_url, _key, options) => {
    auth.options = options
    return { auth: { getUser: auth.getUser } }
  }),
}))

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://project.supabase.co')
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'test-key')
  auth.getUser.mockReset()
})

function request(path = '/') {
  return new NextRequest(`https://example.com${path}`, {
    headers: { cookie: 'sb-project-auth-token.0=stale; sb-project-auth-token.1=token; preference=dark' },
  })
}

describe('session middleware', () => {
  it.each(['refresh_token_not_found', 'refresh_token_already_used'])(
    'clears all session chunks on %s before forwarding to the homepage', async (code) => {
      auth.getUser.mockResolvedValue({ data: { user: null }, error: { code } })
      const response = await middleware(request())
      expect(response.headers.get('x-middleware-request-cookie')).toBe('preference=dark')
      expect(response.cookies.get('sb-project-auth-token.0')?.maxAge).toBe(0)
      expect(response.cookies.get('sb-project-auth-token.1')?.maxAge).toBe(0)
      expect(response.headers.get('cache-control')).toBe('private, no-store')
    },
  )

  it('carries cleared cookies onto the login redirect for protected pages', async () => {
    auth.getUser.mockResolvedValue({ data: { user: null }, error: { code: 'refresh_token_not_found' } })
    const response = await middleware(request('/settings?tab=profile'))
    expect(response.headers.get('location')).toBe('https://example.com/login?redirectTo=%2Fsettings%3Ftab%3Dprofile')
    expect(response.cookies.get('sb-project-auth-token.0')?.maxAge).toBe(0)
  })

  it('forwards rotated cookies and preserves refresh cache headers', async () => {
    auth.getUser.mockImplementation(async () => {
      auth.options.cookies.setAll([
        { name: 'sb-project-auth-token.0', value: 'fresh', options: { path: '/' } },
        { name: 'sb-project-auth-token.1', value: '', options: { path: '/', maxAge: 0 } },
      ], { 'Cache-Control': 'private, no-store', Pragma: 'no-cache' })
      return { data: { user: { id: 'member' } }, error: null }
    })
    const response = await middleware(request('/settings'))
    expect(response.headers.get('x-middleware-request-cookie')).toContain('sb-project-auth-token.0=fresh')
    expect(response.headers.get('x-middleware-request-cookie')).not.toContain('sb-project-auth-token.1')
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(response.headers.get('pragma')).toBe('no-cache')
  })

  it('does not clear session cookies on a temporary auth failure', async () => {
    auth.getUser.mockResolvedValue({ data: { user: null }, error: { code: 'unexpected_failure' } })
    const response = await middleware(request())
    expect(response.cookies.getAll()).toHaveLength(0)
  })
})
