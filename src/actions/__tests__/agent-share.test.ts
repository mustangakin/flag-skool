import { beforeEach, describe, expect, test, vi } from 'vitest'

const db = vi.hoisted(() => ({
  replyFindFirst: vi.fn(),
  replyUpdate: vi.fn(),
  runUpdate: vi.fn(),
  agentFindUnique: vi.fn(),
  courseFindMany: vi.fn(),
  lessonFindMany: vi.fn(),
  transaction: vi.fn(async (ops: unknown[]) => ops),
}))
const session = vi.hoisted(() => ({ principal: vi.fn() }))

vi.mock('@/lib/prisma', () => ({
  prisma: {
    agentReply: { findFirst: db.replyFindFirst, update: db.replyUpdate },
    agentRun: { update: db.runUpdate },
    communityAgent: { findUnique: db.agentFindUnique },
    course: { findMany: db.courseFindMany },
    lesson: { findMany: db.lessonFindMany },
    $transaction: db.transaction,
  },
}))
vi.mock('@/lib/guards', () => ({ principalFromSession: session.principal }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('@/server/agent/jobs', () => ({ kickJobs: vi.fn() }))
vi.mock('@/server/agent/queue', () => ({ enqueue: vi.fn() }))

import { shareAgentReply } from '@/actions/agent'

const REPLY_ID = '22222222-2222-4222-8222-222222222222'

function reply(citations: unknown[]) {
  return { id: REPLY_ID, asker_id: 'asker', visibility: 'private', state: 'visible', outcome: 'answer', citations, run_id: 'run-1' }
}

beforeEach(() => {
  vi.clearAllMocks()
  session.principal.mockResolvedValue({
    ok: true,
    value: { userId: 'asker', isMember: true, canModerate: false, community: { id: 'comm-1' } },
  })
  db.agentFindUnique.mockResolvedValue({ allow_public_answers: true })
  db.courseFindMany.mockResolvedValue([
    { id: 'open', title: 'Start', slug: 's', access_type: 'open', unlock_level: 1, unlock_after_days: null },
    { id: 'paid', title: 'Masterclass', slug: 'm', access_type: 'buy', unlock_level: 1, unlock_after_days: null },
  ])
  db.lessonFindMany.mockResolvedValue([
    { id: 'l-open', module: { course_id: 'open' } },
    { id: 'l-paid', module: { course_id: 'paid' } },
  ])
})

describe('shareAgentReply', () => {
  test('shares an answer built only on content every member can open', async () => {
    db.replyFindFirst.mockResolvedValue(reply([{ kind: 'lesson', id: 'l-open', title: 'Start', href: '/g/classroom/s/l-open' }]))
    expect(await shareAgentReply(REPLY_ID)).toEqual({ success: true })
    expect(db.replyUpdate).toHaveBeenCalledWith({ where: { id: REPLY_ID }, data: { visibility: 'public' } })
  })

  test('refuses to share an answer that cites a paid lesson', async () => {
    db.replyFindFirst.mockResolvedValue(reply([{ kind: 'lesson', id: 'l-paid', title: 'Template', href: '/g/classroom/m/l-paid' }]))
    const res = await shareAgentReply(REPLY_ID)
    expect(res.success).toBe(false)
    expect(db.replyUpdate).not.toHaveBeenCalled()
  })

  test('only the asker can share', async () => {
    session.principal.mockResolvedValue({
      ok: true,
      value: { userId: 'someone-else', isMember: true, canModerate: true, community: { id: 'comm-1' } },
    })
    db.replyFindFirst.mockResolvedValue(reply([]))
    expect((await shareAgentReply(REPLY_ID)).success).toBe(false)
    expect(db.replyUpdate).not.toHaveBeenCalled()
  })

  test('respects a community that keeps answers private', async () => {
    db.agentFindUnique.mockResolvedValue({ allow_public_answers: false })
    db.replyFindFirst.mockResolvedValue(reply([]))
    expect((await shareAgentReply(REPLY_ID)).success).toBe(false)
  })
})
