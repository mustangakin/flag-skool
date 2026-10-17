import { beforeEach, describe, expect, test, vi } from 'vitest'

const communityFindMany = vi.fn()
const membershipGroupBy = vi.fn()

vi.mock('server-only', () => ({}))
vi.mock('@/lib/prisma', () => ({
  prisma: {
    community: { findMany: (...a: unknown[]) => communityFindMany(...a) },
    membership: { groupBy: (...a: unknown[]) => membershipGroupBy(...a) },
  },
}))

const { getDiscoverCommunities } = await import('../discover')

function row(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    slug: id,
    name: id,
    description: 'A community for African creators building online businesses.',
    icon_path: 'https://cdn/icon.webp',
    cover_image_path: 'https://cdn/cover.webp',
    discovery_category: 'Education',
    keywords: 'creators',
    price_kobo: 0,
    ...overrides,
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  membershipGroupBy.mockResolvedValue([])
})

describe('getDiscoverCommunities', () => {
  test('hides listed communities that no longer pass the checklist', async () => {
    communityFindMany.mockResolvedValue([row('ready'), row('no-icon', { icon_path: null }), row('no-keywords', { keywords: ' ' })])

    const result = await getDiscoverCommunities()

    expect(result.map((c) => c.slug)).toEqual(['ready'])
    expect(membershipGroupBy).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ community_id: { in: ['ready'] } }) }),
    )
  })

  test('skips the member count query when nothing qualifies', async () => {
    communityFindMany.mockResolvedValue([row('bare', { cover_image_path: null })])

    expect(await getDiscoverCommunities()).toEqual([])
    expect(membershipGroupBy).not.toHaveBeenCalled()
  })
})
