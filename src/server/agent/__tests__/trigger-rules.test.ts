import { describe, expect, test } from 'vitest'
import { decideTrigger, type TriggerFacts } from '@/server/agent/trigger-rules'

const base: TriggerFacts = {
  mentioned: true,
  configured: true,
  agentEnabled: true,
  isStaff: false,
  askerLevel: 2,
  minLevelToAsk: 1,
  asksLastHour: 0,
  asksPerHour: 10,
  answersThisMonth: 0,
  monthlyCap: 100,
  requestedVisibility: undefined,
  defaultVisibility: 'private',
  allowPublicAnswers: true,
}

describe('decideTrigger', () => {
  test('ignores when not tagged, unconfigured or switched off', () => {
    expect(decideTrigger({ ...base, mentioned: false })).toEqual({ action: 'ignore' })
    expect(decideTrigger({ ...base, configured: false })).toEqual({ action: 'ignore' })
    expect(decideTrigger({ ...base, agentEnabled: false })).toEqual({ action: 'ignore' })
  })

  test('uses the community default visibility, then the asker’s choice', () => {
    expect(decideTrigger(base)).toEqual({ action: 'run', visibility: 'private' })
    expect(decideTrigger({ ...base, requestedVisibility: 'public' })).toEqual({ action: 'run', visibility: 'public' })
  })

  test('forces private when the community disallows public answers', () => {
    expect(decideTrigger({ ...base, requestedVisibility: 'public', allowPublicAnswers: false })).toEqual({
      action: 'run',
      visibility: 'private',
    })
  })

  test('records level, rate and monthly caps instead of running', () => {
    expect(decideTrigger({ ...base, askerLevel: 1, minLevelToAsk: 3 })).toMatchObject({ action: 'record', reason: 'level' })
    expect(decideTrigger({ ...base, asksLastHour: 10 })).toMatchObject({ action: 'record', reason: 'rate' })
    expect(decideTrigger({ ...base, answersThisMonth: 100 })).toMatchObject({ action: 'record', reason: 'cap' })
  })

  test('staff skip the level and hourly limits but not the monthly cap', () => {
    const staff = { ...base, isStaff: true, askerLevel: 1, minLevelToAsk: 5, asksLastHour: 50 }
    expect(decideTrigger(staff)).toEqual({ action: 'run', visibility: 'private' })
    expect(decideTrigger({ ...staff, answersThisMonth: 100 })).toMatchObject({ reason: 'cap' })
  })
})
