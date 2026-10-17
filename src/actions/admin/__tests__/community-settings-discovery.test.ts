import { beforeEach, describe, expect, test, vi } from 'vitest'

const communityUpdate = vi.fn()
let community: Record<string, unknown>

/** A community that passes every Discover requirement. */
function qualifiedCommunity(overrides: Record<string, unknown> = {}) {
  return {
    id: 'comm-1',
    slug: 'eddy-tech',
    plan: 'basic',
    discovery_listed: false,
    icon_path: 'https://cdn/icon.webp',
    cover_image_path: 'https://cdn/cover.webp',
    description: 'A community for African creators building online businesses.',
    discovery_category: 'Tech',
    keywords: 'coding, startups',
    ...overrides,
  }
}

vi.mock('@/lib/guards', () => ({
  requireCommunityAdmin: () =>
    Promise.resolve({ ok: true, value: { userId: 'admin-1', role: 'owner', community } }),
}))

vi.mock('@/lib/prisma', () => ({
  prisma: {
    community: {
      update: (...a: unknown[]) => communityUpdate(...a),
      findFirst: vi.fn().mockResolvedValue(null),
    },
  },
}))

vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: vi.fn() }))
vi.mock('@/lib/image-upload', () => ({ optimizeImageUpload: vi.fn() }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

const { updateCommunitySettings } = await import('../community-settings')

beforeEach(() => {
  vi.clearAllMocks()
  communityUpdate.mockResolvedValue({})
  community = qualifiedCommunity()
})

describe('updateCommunitySettings — Discover listing gate', () => {
  test('rejects listing a community that misses requirements, naming them', async () => {
    community = qualifiedCommunity({ icon_path: null, keywords: null, discovery_category: null })

    const res = await updateCommunitySettings({ discoveryListed: true })

    expect(res.success).toBe(false)
    if (!res.success) {
      expect(res.error).toContain('Add a community icon')
      expect(res.error).toContain('Pick a category')
      expect(res.error).toContain('Add search keywords')
      expect(res.error).not.toContain('Add a cover image')
    }
    expect(communityUpdate).not.toHaveBeenCalled()
  })

  test('lists a community that passes every requirement', async () => {
    const res = await updateCommunitySettings({ discoveryListed: true })

    expect(res).toEqual({ success: true })
    expect(communityUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ discovery_listed: true }) }),
    )
  })

  test('counts category and keywords sent in the same save', async () => {
    community = qualifiedCommunity({ discovery_category: null, keywords: null })

    const res = await updateCommunitySettings({
      discoveryListed: true,
      discoveryCategory: 'Tech',
      keywords: 'coding, startups',
    })

    expect(res).toEqual({ success: true })
  })

  test('rejects clearing a requirement while keeping the listing on', async () => {
    community = qualifiedCommunity({ discovery_listed: true })

    const res = await updateCommunitySettings({ discoveryListed: true, keywords: null })

    expect(res.success).toBe(false)
  })

  test('unlisting is always allowed', async () => {
    community = qualifiedCommunity({ discovery_listed: true, icon_path: null })

    const res = await updateCommunitySettings({ discoveryListed: false })

    expect(res).toEqual({ success: true })
  })

  test('other settings still save when a listed community stops qualifying', async () => {
    community = qualifiedCommunity({ discovery_listed: true })

    const res = await updateCommunitySettings({ description: 'Too short' })

    expect(res).toEqual({ success: true })
  })
})
