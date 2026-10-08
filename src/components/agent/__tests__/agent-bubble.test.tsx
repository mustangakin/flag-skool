import { describe, expect, test, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import type { BubbleView } from '@/lib/agent-bubbles'

const actions = vi.hoisted(() => ({
  getBubble: vi.fn(),
  shareAgentReply: vi.fn(),
  rateAgentReply: vi.fn(async () => ({ success: true })),
  moderateAgentReply: vi.fn(),
  editAgentReply: vi.fn(),
  retryAgentRun: vi.fn(),
}))
vi.mock('@/actions/agent', () => actions)
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))

import { AgentBubble } from '../agent-bubble'

function bubble(over: Partial<BubbleView> = {}): BubbleView {
  return {
    runId: 'run-1',
    replyId: 'rep-1',
    anchor: { postId: 'p1', commentId: 'c1' },
    state: 'answered',
    cappedReason: null,
    visibility: 'public',
    bodyMd: 'Open **Settings**, then Payouts.',
    bodyHtml: '<p>Open <strong>Settings</strong>, then Payouts.</p>',
    citations: [{ kind: 'lesson', id: 'l1', title: 'Connect payouts', href: '/flag-skool/classroom/start/l1' }],
    isMine: false,
    hidden: false,
    pinned: false,
    edited: false,
    myRating: null,
    helpfulCount: 0,
    createdAt: '2026-10-08T10:00:00Z',
    ...over,
  }
}

describe('AgentBubble', () => {
  test('someone else’s public answer starts collapsed and expands in place on click', () => {
    render(<AgentBubble bubble={bubble()} displayName="Co-Host" canModerate={false} />)
    const toggle = screen.getByRole('button', { name: /Co-Host/ })
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('link', { name: /Connect payouts/ })).toBeNull()

    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByRole('link', { name: /Connect payouts/ }).getAttribute('href')).toBe('/flag-skool/classroom/start/l1')
    expect(screen.getByText('Visible to members')).toBeTruthy()
  })

  test('the asker sees their private answer open, with Share with everyone', () => {
    render(<AgentBubble bubble={bubble({ isMine: true, visibility: 'private' })} displayName="Co-Host" canModerate={false} />)
    expect(screen.getByText('Only you can see this')).toBeTruthy()
    expect(screen.getByRole('button', { name: /Share with everyone/ })).toBeTruthy()
  })

  test('nobody else gets a share button, and members get no moderator menu', () => {
    render(<AgentBubble bubble={bubble()} displayName="Co-Host" canModerate={false} />)
    fireEvent.click(screen.getByRole('button', { name: /Co-Host/ }))
    expect(screen.queryByRole('button', { name: /Share with everyone/ })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Answer actions' })).toBeNull()
  })

  test('moderators get the answer menu on public answers', () => {
    render(<AgentBubble bubble={bubble()} displayName="Co-Host" canModerate />)
    fireEvent.click(screen.getByRole('button', { name: /Co-Host/ }))
    expect(screen.getByRole('button', { name: 'Answer actions' })).toBeTruthy()
  })

  test('shows the answering state and the capped reason', () => {
    const { unmount } = render(
      <AgentBubble bubble={bubble({ state: 'answering', replyId: null, bodyMd: null, bodyHtml: null, isMine: true })} displayName="Co-Host" canModerate={false} />,
    )
    expect(screen.getByRole('status').textContent).toContain('Co-Host is answering…')
    unmount()
    render(
      <AgentBubble bubble={bubble({ state: 'capped', cappedReason: 'cap', replyId: null, bodyMd: null, isMine: true })} displayName="Co-Host" canModerate={false} />,
    )
    expect(screen.getByRole('status').textContent).toContain('this month’s answer limit')
  })

  test('rating toggles optimistically', () => {
    render(<AgentBubble bubble={bubble({ isMine: true })} displayName="Co-Host" canModerate={false} />)
    const helpful = screen.getByRole('button', { name: 'Helpful' })
    fireEvent.click(helpful)
    expect(helpful.getAttribute('aria-pressed')).toBe('true')
    expect(actions.rateAgentReply).toHaveBeenCalledWith('rep-1', 1)
  })
})
