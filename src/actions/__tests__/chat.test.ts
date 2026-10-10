import { beforeEach, describe, expect, test, vi } from 'vitest'

const prisma = vi.hoisted(() => ({
  chatMessage: { count: vi.fn() },
}))
const supabase = vi.hoisted(() => ({ getUser: vi.fn() }))

vi.mock('@/lib/prisma', () => ({ prisma }))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ auth: { getUser: supabase.getUser } }),
}))

import { getUnreadChatCount } from '../chat'

const USER_ID = '00000000-0000-4000-8000-000000000001'

beforeEach(() => {
  vi.clearAllMocks()
})

describe('getUnreadChatCount', () => {
  test('counts unread messages across all of the caller\'s threads, signed-in members and non-members alike', async () => {
    supabase.getUser.mockResolvedValue({ data: { user: { id: USER_ID } } })
    prisma.chatMessage.count.mockResolvedValue(4)

    expect(await getUnreadChatCount()).toBe(4)
    expect(prisma.chatMessage.count).toHaveBeenCalledWith({
      where: {
        sender_id: { not: USER_ID },
        read_at: null,
        thread: { OR: [{ a_id: USER_ID }, { b_id: USER_ID }] },
      },
    })
  })

  test('returns 0 when signed out', async () => {
    supabase.getUser.mockResolvedValue({ data: { user: null } })

    expect(await getUnreadChatCount()).toBe(0)
    expect(prisma.chatMessage.count).not.toHaveBeenCalled()
  })
})
