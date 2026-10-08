import { describe, expect, test } from 'vitest'
import { canSeeBubble, canShareCitations, toBubbleView, type RunRow } from '@/lib/agent-bubbles'

function run(over: Partial<RunRow> = {}, reply: Partial<NonNullable<RunRow['reply']>> | null = {}): RunRow {
  return {
    id: 'r1',
    principal_id: 'asker',
    status: 'succeeded',
    error_code: null,
    visibility: 'public',
    anchor_post_id: 'p1',
    anchor_comment_id: null,
    created_at: new Date('2026-10-08T10:00:00Z'),
    reply:
      reply === null
        ? null
        : {
            id: 'rep1',
            outcome: 'answer',
            body_md: 'Go to Settings.',
            citations: [{ kind: 'lesson', id: 'l1', title: 'Payouts', href: '/g/classroom/c/l1' }],
            state: 'visible',
            visibility: 'public',
            edited_by: null,
            helpful_count: 2,
            feedback: [],
            ...reply,
          },
    ...over,
  }
}

const member = { id: 'other', canModerate: false }
const mod = { id: 'mod', canModerate: true }

describe('canSeeBubble', () => {
  test('the asker always sees their own bubble, even while it’s answering', () => {
    expect(canSeeBubble(run({ status: 'queued' }, null), { id: 'asker', canModerate: false })).toBe(true)
  })

  test('others see public answers but never private ones', () => {
    expect(canSeeBubble(run(), member)).toBe(true)
    expect(canSeeBubble(run({}, { visibility: 'private' }), member)).toBe(false)
    expect(canSeeBubble(run({}, { visibility: 'private' }), mod)).toBe(false)
  })

  test('hidden public answers are only visible to moderators', () => {
    expect(canSeeBubble(run({}, { state: 'hidden' }), member)).toBe(false)
    expect(canSeeBubble(run({}, { state: 'hidden' }), mod)).toBe(true)
  })

  test('others never see pending or capped asks', () => {
    expect(canSeeBubble(run({ status: 'queued' }, null), member)).toBe(false)
  })
})

describe('toBubbleView', () => {
  test('maps run status to bubble states', () => {
    expect(toBubbleView(run({ status: 'running' }, null), 'asker').state).toBe('answering')
    expect(toBubbleView(run({ status: 'capped', error_code: 'cap' }, null), 'asker')).toMatchObject({
      state: 'capped',
      cappedReason: 'cap',
    })
    expect(toBubbleView(run({ status: 'failed' }, null), 'asker').state).toBe('failed')
    expect(toBubbleView(run({}, { outcome: 'not_found' }), 'asker').state).toBe('not_found')
    expect(toBubbleView(run(), 'asker')).toMatchObject({ state: 'answered', isMine: true, helpfulCount: 2 })
  })

  test('drops citations that would link off-site', () => {
    const view = toBubbleView(
      run({}, { citations: [{ kind: 'post', id: 'x', title: 'x', href: 'https://evil.example' }, { kind: 'post', id: 'y', title: 'y', href: '//evil' }] }),
      'asker',
    )
    expect(view.citations).toEqual([])
  })
})

describe('canShareCitations', () => {
  const cites = [
    { kind: 'lesson', id: 'open-lesson', title: 'a', href: '/a' },
    { kind: 'post', id: 'p', title: 'b', href: '/b' },
  ]
  test('allows sharing when every cited lesson is open to all members', () => {
    expect(canShareCitations(cites, new Set(['open-lesson']))).toBe(true)
  })
  test('blocks sharing an answer built on a locked lesson', () => {
    expect(canShareCitations(cites, new Set())).toBe(false)
  })
})
