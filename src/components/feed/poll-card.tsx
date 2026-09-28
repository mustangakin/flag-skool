'use client'

import { useState, useTransition } from 'react'
import { votePoll } from '@/actions/posts'
import type { PollView } from '@/types/feed'
import { calculatePollOptions } from '@/lib/poll'
import { Check } from 'lucide-react'

type PollCardProps = {
  poll: PollView
}

export function PollCard({ poll }: PollCardProps) {
  const [selectedId, setSelectedId] = useState<string | null>(poll.myVoteOptionId)
  const [isPending, startTransition] = useTransition()
  const [isChanging, setIsChanging] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Compute local optimistic counts if user just voted or changed vote
  const hasVoted = Boolean(poll.myVoteOptionId) || (selectedId !== null && !isChanging)

  function castVote(optionId: string) {
    if (isPending) return
    setError(null)
    setSelectedId(optionId)
    setIsChanging(false)

    startTransition(async () => {
      const res = await votePoll({ pollId: poll.id, optionId })
      if (!res.success) {
        setError(res.error)
        setSelectedId(poll.myVoteOptionId)
      }
    })
  }

  // Derive counts and percentages reflecting the current selection
  const rawOptions = poll.options.map((opt) => {
    let count = opt.voteCount
    if (poll.myVoteOptionId !== selectedId) {
      if (opt.id === poll.myVoteOptionId) count = Math.max(0, count - 1)
      if (opt.id === selectedId) count += 1
    }
    return { id: opt.id, text: opt.text, voteCount: count }
  })
  const currentTotal = rawOptions.reduce((acc, o) => acc + o.voteCount, 0)
  const displayOptions = calculatePollOptions(rawOptions, currentTotal)

  return (
    <div className="mt-4 rounded-xl border border-border bg-surface-2/60 p-4">
      <div className="space-y-2">
        {displayOptions.map((opt) => {
          const isSelected = selectedId === opt.id
          if (!hasVoted || isChanging) {
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => castVote(opt.id)}
                disabled={isPending}
                className="group flex w-full items-center justify-between rounded-lg border border-border bg-surface px-4 py-3 text-left transition-all hover:border-accent hover:bg-surface-2"
              >
                <span className="text-sm font-medium text-fg group-hover:text-accent">
                  {opt.text}
                </span>
                <span className="size-4 rounded-full border border-border group-hover:border-accent" />
              </button>
            )
          }

          return (
            <div
              key={opt.id}
              className={`relative overflow-hidden rounded-lg border p-3 text-sm transition-colors ${
                isSelected
                  ? 'border-accent bg-accent/5 font-semibold text-fg'
                  : 'border-border bg-surface text-fg-muted'
              }`}
            >
              {/* Animated progress bar fill */}
              <div
                className={`absolute inset-0 origin-left transition-transform duration-240 ease-out ${
                  isSelected ? 'bg-accent-soft' : 'bg-surface-2'
                }`}
                style={{ transform: `scaleX(${opt.percentage / 100})` }}
              />

              <div className="relative flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 truncate">
                  {isSelected && (
                    <Check size={16} className="shrink-0 text-fg" aria-hidden />
                  )}
                  <span className="truncate">{opt.text}</span>
                </span>
                <span className="shrink-0 text-xs font-semibold tabular-nums text-fg-muted">
                  {opt.percentage}%
                </span>
              </div>
            </div>
          )
        })}
      </div>

      <div className="mt-3 flex items-center justify-between text-xs text-fg-subtle">
        <span>
          {currentTotal} {currentTotal === 1 ? 'vote' : 'votes'}
        </span>
        {hasVoted && !isChanging && (
          <button
            type="button"
            onClick={() => setIsChanging(true)}
            className="font-medium text-link hover:underline"
          >
            Change vote
          </button>
        )}
        {isChanging && (
          <button
            type="button"
            onClick={() => setIsChanging(false)}
            className="font-medium text-fg-muted hover:underline"
          >
            Cancel
          </button>
        )}
      </div>

      {error && <p className="mt-2 text-xs text-danger">{error}</p>}
    </div>
  )
}
