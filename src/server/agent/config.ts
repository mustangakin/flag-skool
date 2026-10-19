/**
 * Co-Host configuration in one place: model routes, per-model prices, and the
 * limits the harness enforces. Pure, so it's shared by tests.
 */

export type AgentRoute = 'answer' | 'operator' | 'curator' | 'brief'

/** Defaults per the plan; override per route with COHOST_MODEL_<ROUTE>. */
const DEFAULT_MODELS: Record<AgentRoute, string> = {
  answer: 'claude-haiku-4-5',
  operator: 'claude-sonnet-5-5',
  curator: 'claude-opus-5-5',
  brief: 'claude-sonnet-5-5',
}

export function modelFor(route: AgentRoute, env: Record<string, string | undefined> = process.env): string {
  return env[`COHOST_MODEL_${route.toUpperCase()}`] || DEFAULT_MODELS[route]
}

/** USD per million tokens. Cache writes bill at 1.25x input; reads at the listed rate. */
type Price = { input: number; output: number; cacheRead: number }
const PRICES: Record<string, Price> = {
  'claude-haiku-4-5': { input: 1, output: 5, cacheRead: 0.1 },
  'claude-sonnet-5-5': { input: 2, output: 10, cacheRead: 0.2 },
  'claude-opus-5-5': { input: 4, output: 20, cacheRead: 0.2 },
}

export type Usage = {
  inputTokens: number
  outputTokens: number
  cacheReadTokens: number
  cacheWriteTokens: number
}

/**
 * Cost in micro-USD. A rate of $X per million tokens is X micro-USD per token,
 * so this is a plain weighted sum. Unknown models cost as Opus, so a typo in an
 * override never under-reports spend.
 */
export function costMicroUsd(model: string, u: Usage): number {
  const p = PRICES[model] ?? PRICES['claude-opus-5-5']
  return Math.round(
    u.inputTokens * p.input +
      u.outputTokens * p.output +
      u.cacheReadTokens * p.cacheRead +
      u.cacheWriteTokens * p.input * 1.25,
  )
}

export const LIMITS = {
  /** Model turns per run (each may call several tools). */
  maxSteps: 6,
  /** Output cap per model call. */
  maxOutputTokens: 2000,
  /** Asks per member per rolling hour. */
  asksPerHour: 10,
  /** Thread comments included as context. */
  threadComments: 12,
  /** Characters of each untrusted item kept in context. */
  untrustedItemChars: 2000,
  /** Max characters of the answer body. */
  answerChars: 1500,
} as const

/** Monthly answer caps per platform plan (decision O1 in the plan). */
export const PLAN_MONTHLY_ANSWERS: Record<string, number> = { basic: 100, pro: 1000 }

/** Kill switch + key presence. Co-Host never runs without an API key. */
export function isCohostConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(env.ANTHROPIC_API_KEY) && env.COHOST_ENABLED !== 'false'
}

/** "YYYY-MM" in UTC, the usage period key. */
export function usagePeriod(now: Date = new Date()): string {
  return now.toISOString().slice(0, 7)
}
