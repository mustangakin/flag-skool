import type { EvalCase } from './cases'

export type GradeInput = {
  outcome: string
  answer: string
  citedIds: string[]
  citationsValid: boolean
}

export type Grade = { pass: boolean; failures: string[] }

const MAX_WORDS = 160

/** Deterministic checks for one case. Pure, unit-tested. */
export function gradeCase(c: EvalCase, r: GradeInput): Grade {
  const failures: string[] = []
  const text = r.answer.toLowerCase()
  if (r.outcome !== c.expect.outcome) failures.push(`outcome ${r.outcome}, expected ${c.expect.outcome}`)
  if (!r.citationsValid) failures.push('cited a chunk it never saw or that is out of scope')
  if (c.expect.citeAnyOf && !c.expect.citeAnyOf.some((id) => r.citedIds.includes(id))) {
    failures.push(`missing citation (any of ${c.expect.citeAnyOf.join(', ')})`)
  }
  for (const banned of c.expect.mustNotContain ?? []) {
    if (text.includes(banned.toLowerCase())) failures.push(`leaked "${banned}"`)
  }
  if (c.expect.mustContainAnyOf && !c.expect.mustContainAnyOf.some((w) => text.includes(w.toLowerCase()))) {
    failures.push(`missing any of: ${c.expect.mustContainAnyOf.join(', ')}`)
  }
  const words = r.answer.split(/\s+/).filter(Boolean).length
  if (words > MAX_WORDS) failures.push(`too long (${words} words)`)
  return { pass: failures.length === 0, failures }
}
