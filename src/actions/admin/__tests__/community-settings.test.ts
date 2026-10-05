import { beforeEach, describe, expect, test, vi } from 'vitest'

const prisma = vi.hoisted(() => ({ community: { update: vi.fn(), findFirst: vi.fn() } }))
const guards = vi.hoisted(() => ({ requireCommunityAdmin: vi.fn() }))

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('@/lib/prisma', () => ({ prisma }))
vi.mock('@/lib/guards', () => guards)
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: vi.fn() }))
vi.mock('@/lib/image-upload', () => ({ optimizeImageUpload: vi.fn() }))

import { updateCommunitySettings } from '../community-settings'

const READY = {
  id: 'c1',
  slug: 'flag-skool',
  plan: 'pro',
  icon_path: 'https://cdn/icon.webp',
  cover_image_path: 'https://cdn/cover.webp',
  description: 'A community for African creators building online businesses.',
  discovery_category: 'Business',
  keywords: 'creators',
  discovery_listed: false,
}

function actingAs(role: 'owner' | 'admin', community: Record<string, unknown> = READY) {
  guards.requireCommunityAdmin.mockResolvedValue({ ok: true, value: { userId: 'u1', role, community } })
}

beforeEach(() => {
  vi.clearAllMocks()
  prisma.community.update.mockResolvedValue({})
})

describe('updateCommunitySettings — discovery', () => {
  test('lists a community whose checklist is complete', async () => {
    actingAs('admin')
    const res = await updateCommunitySettings({ discoveryListed: true })
    expect(res).toEqual({ success: true })
    expect(prisma.community.update).toHaveBeenCalledWith({
      where: { id: 'c1' },
      data: expect.objectContaining({ discovery_listed: true }),
    })
  })

  test('refuses to list an incomplete community', async () => {
    actingAs('admin', { ...READY, icon_path: null })
    const res = await updateCommunitySettings({ discoveryListed: true })
    expect(res.success).toBe(false)
    if (!res.success) expect(res.error).toMatch(/community icon/)
    expect(prisma.community.update).not.toHaveBeenCalled()
  })

  test('checks the values being saved, not just the stored ones', async () => {
    actingAs('admin', { ...READY, keywords: null })
    const res = await updateCommunitySettings({ discoveryListed: true, keywords: 'creators, money' })
    expect(res.success).toBe(true)
  })

  test('removing a required field unlists a listed community', async () => {
    actingAs('admin', { ...READY, discovery_listed: true })
    const res = await updateCommunitySettings({ coverImagePath: null })
    expect(res).toMatchObject({ success: true, notice: expect.stringMatching(/removed from Discover/) })
    expect(prisma.community.update).toHaveBeenCalledWith({
      where: { id: 'c1' },
      data: expect.objectContaining({ cover_image_path: null, discovery_listed: false }),
    })
  })

  test('unlisting is always allowed', async () => {
    actingAs('admin', { ...READY, icon_path: null, discovery_listed: true })
    const res = await updateCommunitySettings({ discoveryListed: false })
    expect(res).toEqual({ success: true })
  })
})

describe('updateCommunitySettings — money is owner-only', () => {
  test('admins cannot change pricing or affiliates', async () => {
    actingAs('admin')
    expect((await updateCommunitySettings({ priceKobo: 500_000 })).success).toBe(false)
    expect((await updateCommunitySettings({ pricingType: 'free' })).success).toBe(false)
    expect((await updateCommunitySettings({ affiliatePct: 10 })).success).toBe(false)
    expect(prisma.community.update).not.toHaveBeenCalled()
  })

  test('the owner can change pricing', async () => {
    actingAs('owner')
    expect(await updateCommunitySettings({ priceKobo: 500_000 })).toEqual({ success: true })
  })
})
