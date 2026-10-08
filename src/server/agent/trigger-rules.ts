/**
 * Whether a tag gets an answer, and with what visibility. Pure.
 */
export type TriggerFacts = {
  mentioned: boolean
  configured: boolean
  agentEnabled: boolean
  isStaff: boolean
  askerLevel: number
  minLevelToAsk: number
  asksLastHour: number
  asksPerHour: number
  answersThisMonth: number
  monthlyCap: number
  requestedVisibility: 'private' | 'public' | undefined
  defaultVisibility: string
  allowPublicAnswers: boolean
}

export type TriggerDecision =
  | { action: 'ignore' }
  | { action: 'record'; status: 'capped'; reason: 'level' | 'rate' | 'cap'; visibility: 'private' | 'public' }
  | { action: 'run'; visibility: 'private' | 'public' }

export function decideTrigger(f: TriggerFacts): TriggerDecision {
  if (!f.mentioned || !f.configured || !f.agentEnabled) return { action: 'ignore' }

  const wanted = f.requestedVisibility ?? (f.defaultVisibility === 'public' ? 'public' : 'private')
  const visibility = wanted === 'public' && f.allowPublicAnswers ? 'public' : 'private'

  if (!f.isStaff && f.askerLevel < f.minLevelToAsk) return { action: 'record', status: 'capped', reason: 'level', visibility }
  if (!f.isStaff && f.asksLastHour >= f.asksPerHour) return { action: 'record', status: 'capped', reason: 'rate', visibility }
  if (f.answersThisMonth >= f.monthlyCap) return { action: 'record', status: 'capped', reason: 'cap', visibility }
  return { action: 'run', visibility }
}
