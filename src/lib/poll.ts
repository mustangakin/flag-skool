import type { PollOptionView, PollView } from '@/types/feed'

export const MIN_POLL_OPTIONS = 2
export const MAX_POLL_OPTIONS = 10
export const POLL_OPTION_MAX_LENGTH = 100

export type RawPollOption = {
  id: string
  text: string
  voteCount: number
}

/**
 * Computes percentage breakdown for poll options.
 * Invariants:
 * - Empty votes -> 0% for each option.
 * - Non-empty votes -> rounded whole percentage per option.
 */
export function calculatePollOptions(options: RawPollOption[], totalVotes: number): PollOptionView[] {
  return options.map((opt) => {
    const percentage = totalVotes > 0 ? Math.round((opt.voteCount / totalVotes) * 100) : 0
    return {
      id: opt.id,
      text: opt.text,
      voteCount: opt.voteCount,
      percentage,
    }
  })
}

export function toPollView(args: {
  id: string
  rawOptions: RawPollOption[]
  myVoteOptionId: string | null
}): PollView {
  const totalVotes = args.rawOptions.reduce((acc, opt) => acc + opt.voteCount, 0)
  const options = calculatePollOptions(args.rawOptions, totalVotes)
  return {
    id: args.id,
    options,
    totalVotes,
    myVoteOptionId: args.myVoteOptionId,
  }
}
