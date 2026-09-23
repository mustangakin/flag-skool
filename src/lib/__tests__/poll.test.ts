import { describe, expect, it } from 'vitest'
import { calculatePollOptions, toPollView } from '../poll'

describe('poll calculations', () => {
  it('returns 0% when there are zero votes', () => {
    const raw = [
      { id: '1', text: 'Option A', voteCount: 0 },
      { id: '2', text: 'Option B', voteCount: 0 },
    ]
    const options = calculatePollOptions(raw, 0)
    expect(options[0].percentage).toBe(0)
    expect(options[1].percentage).toBe(0)
  })

  it('calculates correct percentages when votes are cast', () => {
    const raw = [
      { id: '1', text: 'Option A', voteCount: 75 },
      { id: '2', text: 'Option B', voteCount: 25 },
    ]
    const options = calculatePollOptions(raw, 100)
    expect(options[0].percentage).toBe(75)
    expect(options[1].percentage).toBe(25)
  })

  it('constructs PollView accurately with user vote and total count', () => {
    const raw = [
      { id: 'opt-1', text: 'Yes', voteCount: 2 },
      { id: 'opt-2', text: 'No', voteCount: 1 },
      { id: 'opt-3', text: 'Maybe', voteCount: 1 },
    ]
    const view = toPollView({
      id: 'poll-123',
      rawOptions: raw,
      myVoteOptionId: 'opt-1',
    })

    expect(view.id).toBe('poll-123')
    expect(view.totalVotes).toBe(4)
    expect(view.myVoteOptionId).toBe('opt-1')
    expect(view.options).toHaveLength(3)
    expect(view.options[0].percentage).toBe(50)
    expect(view.options[1].percentage).toBe(25)
    expect(view.options[2].percentage).toBe(25)
  })
})
