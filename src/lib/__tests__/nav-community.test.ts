import { beforeEach, describe, expect, test, vi } from 'vitest'

let referer: string | null = null
const communityFindUnique = vi.fn()
const membershipFindUnique = vi.fn()

vi.mock('next/headers', () => ({
  headers: () => Promise.resolve(new Headers(referer ? { referer } : {})),
}))

vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }))

vi.mock('@/lib/prisma', () => ({
  prisma: {
    community: { findUnique: (...a: unknown[]) => communityFindUnique(...a) },
    membership: { findUnique: (...a: unknown[]) => membershipFindUnique(...a) },
  },
}))

const { getNavCommunity } = await import('../community')

const USER = 'user-1'

function community(slug: string, ownerId = 'someone-else') {
  return { id: `id-${slug}`, slug, name: slug, owner_id: ownerId, icon_path: null }
}

function switcher(slug: string) {
  return { id: `id-${slug}`, slug, name: slug, iconPath: null }
}

const COMMUNITIES: Record<string, ReturnType<typeof community>> = {
  'flag-skool-hub': community('flag-skool-hub', USER),
  dansmog: community('dansmog'),
  strangers: community('strangers'),
}

beforeEach(() => {
  vi.clearAllMocks()
  referer = null
  communityFindUnique.mockImplementation(({ where }: { where: { slug: string } }) =>
    Promise.resolve(COMMUNITIES[where.slug] ?? null),
  )
  membershipFindUnique.mockImplementation(
    ({ where }: { where: { community_id_user_id: { community_id: string } } }) =>
      Promise.resolve(
        where.community_id_user_id.community_id === 'id-dansmog' ? { status: 'active' } : null,
      ),
  )
})

describe('getNavCommunity', () => {
  test('uses the community the user came from when they are a member of it', async () => {
    referer = 'https://flagskool.com/dansmog/community'

    const res = await getNavCommunity(USER, { owned: [switcher('flag-skool-hub')], memberOf: [switcher('dansmog')] })

    expect(res?.slug).toBe('dansmog')
  })

  test('uses the community the user came from when they own it', async () => {
    referer = 'https://flagskool.com/flag-skool-hub/classroom'

    const res = await getNavCommunity(USER, { owned: [switcher('flag-skool-hub')], memberOf: [switcher('dansmog')] })

    expect(res?.slug).toBe('flag-skool-hub')
  })

  test('ignores a referring community the user does not belong to', async () => {
    referer = 'https://flagskool.com/strangers/about'

    const res = await getNavCommunity(USER, { owned: [], memberOf: [switcher('dansmog')] })

    expect(res?.slug).toBe('dansmog')
  })

  test('falls back to an owned community before a joined one', async () => {
    const res = await getNavCommunity(USER, { owned: [switcher('flag-skool-hub')], memberOf: [switcher('dansmog')] })

    expect(res?.slug).toBe('flag-skool-hub')
  })

  test('returns null for a user with no communities instead of redirecting', async () => {
    const res = await getNavCommunity(USER, { owned: [], memberOf: [] })

    expect(res).toBeNull()
  })

  test('never depends on the old primary flag-skool community', async () => {
    referer = 'https://flagskool.com/settings/profile'

    await getNavCommunity(USER, { owned: [], memberOf: [switcher('dansmog')] })

    const slugs = communityFindUnique.mock.calls.map(([arg]) => (arg as { where: { slug: string } }).where.slug)
    expect(slugs).not.toContain('flag-skool')
  })
})
