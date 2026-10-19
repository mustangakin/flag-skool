'use client'

import { useEffect, useId, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { BookOpen, CalendarDays, ChevronDown, Ellipsis, Eye, EyeOff, FileText, Pencil, Pin, PinOff, RotateCcw, Share2, ThumbsDown, ThumbsUp } from 'lucide-react'
import type { BubbleView } from '@/lib/agent-bubbles'
import {
  editAgentReply,
  getBubble,
  moderateAgentReply,
  rateAgentReply,
  retryAgentRun,
  shareAgentReply,
} from '@/actions/agent'
import { Dropdown, DropdownItem } from '@/components/ui/dropdown'
import { NoticeDialog } from '@/components/ui/confirm-dialog'
import { Button } from '@/components/ui/button'
import { fieldControlClasses } from '@/components/ui/field'
import { CohostMark } from '@/components/agent/cohost-mark'

const POLL_START_MS = 2000
const POLL_MAX_MS = 5000
const POLL_GIVE_UP_MS = 90_000

const CAPPED_COPY: Record<string, string> = {
  level: 'Co-Host unlocks at a higher level in this community.',
  rate: 'You’ve asked a lot this hour. Try again a bit later.',
  cap: 'Co-Host has reached this month’s answer limit for the community.',
}

type AgentBubbleProps = {
  bubble: BubbleView
  displayName: string
  canModerate: boolean
}

/** First readable line of the answer, for the collapsed preview. */
function preview(md: string | null): string {
  if (!md) return ''
  return md.replace(/[*_`#>[\]()-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 140)
}

function CitationIcon({ kind }: { kind: string }) {
  if (kind === 'lesson') return <BookOpen size={14} aria-hidden />
  if (kind === 'event') return <CalendarDays size={14} aria-hidden />
  return <FileText size={14} aria-hidden />
}

/** Polls a run until Co-Host has answered, backing off from 2s to 5s, giving up after 90s. */
function useAnsweringPoll(view: BubbleView, onUpdate: (next: BubbleView) => void) {
  const answering = view.state === 'answering'
  const onUpdateRef = useRef(onUpdate)
  useEffect(() => {
    onUpdateRef.current = onUpdate
  })
  useEffect(() => {
    if (!answering) return
    let delay = POLL_START_MS
    let stopped = false
    let timer: ReturnType<typeof setTimeout>
    const started = Date.now()
    async function tick() {
      if (stopped) return
      const next = await getBubble(view.runId)
      if (stopped) return
      if (next && next.state !== 'answering') {
        onUpdateRef.current(next)
        return
      }
      if (Date.now() - started > POLL_GIVE_UP_MS) return
      delay = Math.min(delay * 1.5, POLL_MAX_MS)
      timer = setTimeout(tick, delay)
    }
    timer = setTimeout(tick, delay)
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [answering, view.runId])
}

/**
 * A Co-Host answer attached to the post or comment that tagged it. Collapsed
 * to one line by default; clicking expands it in place. Never a chat.
 */
export function AgentBubble({ bubble, displayName, canModerate }: AgentBubbleProps) {
  const [view, setView] = useState(bubble)
  const [open, setOpen] = useState(bubble.isMine && bubble.state !== 'answering')
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(bubble.bodyMd ?? '')
  const [notice, setNotice] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const router = useRouter()
  const panelId = useId()

  useAnsweringPoll(view, (next) => {
    setView(next)
    setOpen(true)
  })

  function act(fn: () => Promise<{ success: boolean; error?: string }>, after?: () => void) {
    startTransition(async () => {
      const res = await fn()
      if (!res.success) {
        setNotice(res.error ?? 'Something went wrong. Try again.')
        return
      }
      after?.()
      router.refresh()
    })
  }

  function rate(value: 1 | -1) {
    const next = view.myRating === value ? 0 : value
    const prev = view.myRating
    setView((v) => ({
      ...v,
      myRating: next === 0 ? null : next,
      helpfulCount: v.helpfulCount + (next === 1 ? 1 : 0) - (prev === 1 ? 1 : 0),
    }))
    startTransition(async () => {
      const res = await rateAgentReply(view.replyId!, next)
      if (!res.success) setNotice(res.error)
    })
  }

  const answered = view.state === 'answered' || view.state === 'not_found' || view.state === 'refused'
  const summary =
    view.state === 'answering'
      ? `${displayName} is answering…`
      : view.state === 'capped'
        ? (CAPPED_COPY[view.cappedReason ?? ''] ?? `${displayName} can’t answer right now.`)
        : view.state === 'failed'
          ? `${displayName} couldn’t answer this time.`
          : preview(view.bodyMd)

  return (
    <div className={`mt-2 rounded-card border border-border bg-surface-2 ${view.hidden ? 'opacity-70' : ''}`}>
      <div className="flex items-start gap-2 p-2.5">
        <CohostMark size="xs" />
        <button
          type="button"
          aria-expanded={answered ? open : undefined}
          aria-controls={answered ? panelId : undefined}
          disabled={!answered}
          onClick={() => setOpen((o) => !o)}
          className="min-w-0 flex-1 text-left disabled:cursor-default"
        >
          <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="text-sm font-semibold text-fg">{displayName}</span>
            <span className="rounded-md bg-surface-3 px-1.5 text-caption font-semibold text-fg-muted">AI</span>
            {view.pinned && (
              <span className="inline-flex items-center gap-1 text-caption text-fg-muted">
                <Pin size={12} aria-hidden className="rotate-45" /> Top answer
              </span>
            )}
            {view.hidden && <span className="text-caption text-fg-muted">Hidden from members</span>}
            <span className="text-caption text-fg-subtle">
              {view.visibility === 'private' ? 'Only you can see this' : 'Visible to members'}
            </span>
          </span>
          {(!open || !answered) && (
            <span role="status" aria-live="polite" className={`mt-0.5 block text-sm ${view.state === 'answering' ? 'text-fg-muted' : 'text-fg'} ${answered ? 'line-clamp-1' : ''}`}>
              {view.state === 'answering' && <span className="mr-1.5 inline-block size-1.5 animate-pulse rounded-full bg-fg-muted align-middle motion-reduce:animate-none" />}
              {summary}
            </span>
          )}
        </button>
        {answered && (
          <ChevronDown
            size={16}
            aria-hidden
            className={`mt-1 shrink-0 text-fg-subtle transition-transform duration-[180ms] motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}
          />
        )}
        {view.state === 'failed' && view.isMine && (
          <Button variant="ghost" size="sm" isLoading={isPending} onClick={() => act(() => retryAgentRun(view.runId))}>
            <RotateCcw size={14} aria-hidden /> Retry
          </Button>
        )}
      </div>

      {answered && open && (
        <div id={panelId} className="border-t border-border px-3 pb-3 pt-2.5">
          {editing ? (
            <div>
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                rows={5}
                aria-label="Edit the answer"
                className={`${fieldControlClasses} px-3 py-2`}
              />
              <div className="mt-2 flex justify-end gap-2">
                <Button variant="ghost" size="sm" onClick={() => setEditing(false)}>Cancel</Button>
                <Button
                  size="sm"
                  isLoading={isPending}
                  onClick={() => act(() => editAgentReply(view.replyId!, draft), () => setEditing(false))}
                >
                  Save answer
                </Button>
              </div>
            </div>
          ) : (
            <div className="lesson-prose text-sm" dangerouslySetInnerHTML={{ __html: view.bodyHtml ?? '' }} />
          )}
          {view.edited && !editing && <p className="mt-1.5 text-caption text-fg-subtle">Edited by the community team</p>}

          {view.citations.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Sources">
              {view.citations.map((c) => (
                <li key={`${c.kind}-${c.id}`}>
                  <Link
                    href={c.href}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-pill border border-border bg-surface px-3 text-caption font-medium text-fg-muted transition-colors hover:border-border-strong hover:text-fg"
                  >
                    <CitationIcon kind={c.kind} />
                    <span className="max-w-[16rem] truncate">{c.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}

          {view.replyId && (
            <div className="mt-3 flex flex-wrap items-center gap-1 text-caption text-fg-subtle">
              <button
                type="button"
                aria-label="Helpful"
                aria-pressed={view.myRating === 1}
                onClick={() => rate(1)}
                className={`inline-flex h-9 items-center gap-1 rounded-md px-2 hover:bg-surface-3 ${view.myRating === 1 ? 'text-fg' : ''}`}
              >
                <ThumbsUp size={15} aria-hidden />
                <span className="tabular-nums">{view.helpfulCount > 0 ? view.helpfulCount : ''}</span>
              </button>
              <button
                type="button"
                aria-label="Not helpful"
                aria-pressed={view.myRating === -1}
                onClick={() => rate(-1)}
                className={`inline-flex h-9 items-center rounded-md px-2 hover:bg-surface-3 ${view.myRating === -1 ? 'text-fg' : ''}`}
              >
                <ThumbsDown size={15} aria-hidden />
              </button>
              {view.isMine && view.visibility === 'private' && view.state === 'answered' && (
                <button
                  type="button"
                  onClick={() => act(() => shareAgentReply(view.replyId!))}
                  disabled={isPending}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md px-2 font-medium hover:bg-surface-3 hover:text-fg"
                >
                  <Share2 size={15} aria-hidden /> Share with everyone
                </button>
              )}
              <span className="flex-1" />
              {canModerate && view.visibility === 'public' && (
                <Dropdown
                  align="right"
                  label="Answer actions"
                  trigger={
                    <span className="grid size-9 place-items-center rounded-md hover:bg-surface-3 hover:text-fg">
                      <Ellipsis size={16} aria-hidden />
                    </span>
                  }
                >
                  <DropdownItem onSelect={() => act(() => moderateAgentReply(view.replyId!, view.pinned ? 'unpin' : 'pin'))}>
                    {view.pinned ? <PinOff size={16} aria-hidden /> : <Pin size={16} aria-hidden />}
                    {view.pinned ? 'Unpin answer' : 'Pin as top answer'}
                  </DropdownItem>
                  <DropdownItem onSelect={() => { setDraft(view.bodyMd ?? ''); setEditing(true) }}>
                    <Pencil size={16} aria-hidden /> Edit answer
                  </DropdownItem>
                  <DropdownItem onSelect={() => act(() => moderateAgentReply(view.replyId!, view.hidden ? 'unhide' : 'hide'))}>
                    {view.hidden ? <Eye size={16} aria-hidden /> : <EyeOff size={16} aria-hidden />}
                    {view.hidden ? 'Show to members' : 'Hide from members'}
                  </DropdownItem>
                </Dropdown>
              )}
            </div>
          )}
          {view.isMine && view.visibility === 'private' && (
            <p className="mt-1 text-caption text-fg-subtle">Community staff can review {displayName} activity.</p>
          )}
        </div>
      )}
      <NoticeDialog message={notice} onClose={() => setNotice(null)} />
    </div>
  )
}
