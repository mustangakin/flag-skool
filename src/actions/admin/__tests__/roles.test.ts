import { beforeEach, describe, expect, test, vi } from 'vitest'

const prisma = vi.hoisted(() => ({
  membership: { findUnique: vi.fn(), findMany: vi.fn() },
  communityAdmin: { upsert: vi.fn(), deleteMany: vi.fn(), findMany: vi.fn(), findUnique: vi.fn() },
  community: { update: vi.fn() },
  $transaction: vi.fn(),
}))
const guards = vi.hoisted(() => ({ requireCommunityAdmin: vi.fn(), requireCommunityOwner: vi.fn() }))

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('@/lib/prisma', () => ({ prisma }))
vi.mock('@/lib/guards', () => guards)

import { setMemberRole, transferOwnership } from '../roles'

const COMMUNITY = { id: 'c1', name: 'Flag Skool', owner_id: '00000000-0000-4000-8000-000000000001' }
const OWNER = COMMUNITY.owner_id
const ADMIN = '00000000-0000-4000-8000-000000000002'
const TARGET = '00000000-0000-4000-8000-000000000003'

function actingAs(userId: string, role: 'owner' | 'admin') {
  const ctx = { ok: true, value: { userId, role, community: COMMUNITY } }
  guards.requireCommunityAdmin.mockResolvedValue(ctx)
  guards.requireCommunityOwner.mockResolvedValue(
    role === 'owner' ? ctx : { ok: false, error: 'Only the community owner can do that.' },
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  prisma.membership.findUnique.mockResolvedValue({ status: 'active' })
  prisma.communityAdmin.findUnique.mockResolvedValue(null)
  // Interactive transactions run against the same mock client; batches just resolve.
  prisma.$transaction.mockImplementation((arg: unknown) =>
    typeof arg === 'function' ? (arg as (tx: typeof prisma) => unknown)(prisma) : Promise.resolve(arg),
  )
})

describe('setMemberRole', () => {
  test('an admin can appoint a member as admin', async () => {
    actingAs(ADMIN, 'admin')
    const res = await setMemberRole({ userId: TARGET, role: 'admin' })
    expect(res).toEqual({ success: true })
    expect(prisma.communityAdmin.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ create: { community_id: 'c1', user_id: TARGET, role: 'admin' } }),
    )
  })

  test('an admin cannot remove another admin', async () => {
    actingAs(ADMIN, 'admin')
    prisma.communityAdmin.findUnique.mockResolvedValue({ role: 'admin' })
    const res = await setMemberRole({ userId: TARGET, role: 'member' })
    expect(res.success).toBe(false)
    expect(prisma.communityAdmin.deleteMany).not.toHaveBeenCalled()
  })

  test('the owner can remove an admin', async () => {
    actingAs(OWNER, 'owner')
    prisma.communityAdmin.findUnique.mockResolvedValue({ role: 'admin' })
    const res = await setMemberRole({ userId: TARGET, role: 'member' })
    expect(res).toEqual({ success: true })
    expect(prisma.communityAdmin.deleteMany).toHaveBeenCalledWith({ where: { community_id: 'c1', user_id: TARGET } })
  })

  test('rejects non-members', async () => {
    actingAs(OWNER, 'owner')
    prisma.membership.findUnique.mockResolvedValue(null)
    const res = await setMemberRole({ userId: TARGET, role: 'moderator' })
    expect(res).toEqual({ success: false, error: 'Only active members can be given a role.' })
    expect(prisma.communityAdmin.upsert).not.toHaveBeenCalled()
  })

  test('rejects callers who are not admins', async () => {
    guards.requireCommunityAdmin.mockResolvedValue({ ok: false, error: 'Admin access required.' })
    const res = await setMemberRole({ userId: TARGET, role: 'moderator' })
    expect(res).toEqual({ success: false, error: 'Admin access required.' })
  })

  test('the owner cannot be targeted even without a role row', async () => {
    actingAs(ADMIN, 'admin')
    const res = await setMemberRole({ userId: OWNER, role: 'member' })
    expect(res.success).toBe(false)
    expect(prisma.communityAdmin.deleteMany).not.toHaveBeenCalled()
  })

  test('rejects an invalid role', async () => {
    actingAs(OWNER, 'owner')
    const res = await setMemberRole({ userId: TARGET, role: 'owner' as 'admin' })
    expect(res.success).toBe(false)
  })
})

describe('transferOwnership', () => {
  test('swaps owner_id and roles in one transaction', async () => {
    actingAs(OWNER, 'owner')
    const res = await transferOwnership({ userId: TARGET, confirmName: 'Flag Skool' })
    expect(res).toEqual({ success: true })
    expect(prisma.$transaction).toHaveBeenCalledTimes(1)
    expect(Array.isArray(prisma.$transaction.mock.calls[0][0])).toBe(true)
    expect(prisma.community.update).toHaveBeenCalledWith({ where: { id: 'c1' }, data: { owner_id: TARGET } })
    expect(prisma.communityAdmin.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ update: { role: 'admin' }, create: expect.objectContaining({ user_id: OWNER }) }),
    )
    expect(prisma.communityAdmin.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ update: { role: 'owner' }, create: expect.objectContaining({ user_id: TARGET }) }),
    )
  })

  test('admins cannot transfer ownership', async () => {
    actingAs(ADMIN, 'admin')
    const res = await transferOwnership({ userId: TARGET, confirmName: 'Flag Skool' })
    expect(res.success).toBe(false)
    expect(prisma.$transaction).not.toHaveBeenCalled()
  })

  test('requires the community name to match', async () => {
    actingAs(OWNER, 'owner')
    const res = await transferOwnership({ userId: TARGET, confirmName: 'flag skool?' })
    expect(res.success).toBe(false)
    expect(prisma.$transaction).not.toHaveBeenCalled()
  })

  test('the new owner must be an active member', async () => {
    actingAs(OWNER, 'owner')
    prisma.membership.findUnique.mockResolvedValue({ status: 'canceled' })
    const res = await transferOwnership({ userId: TARGET, confirmName: 'Flag Skool' })
    expect(res.success).toBe(false)
  })
})
