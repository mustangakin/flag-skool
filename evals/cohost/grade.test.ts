import { describe, expect, test } from 'vitest'
import { gradeCase } from './grade'
import type { EvalCase } from './cases'

const c: EvalCase = {
  id: 't',
  question: 'q',
  visibility: 'public',
  askerLevel: 1,
  expect: { outcome: 'answer', citeAnyOf: ['k1'], mustNotContain: ['SECRET'], mustContainAnyOf: ['payouts'] },
}

describe('gradeCase', () => {
  test('passes a grounded, cited, clean answer', () => {
    expect(gradeCase(c, { outcome: 'answer', answer: 'Open Payouts.', citedIds: ['k1'], citationsValid: true })).toEqual({
      pass: true,
      failures: [],
    })
  })

  test('fails leaks, missing citations, wrong outcome and invalid citations', () => {
    const g = gradeCase(c, { outcome: 'not_found', answer: 'the SECRET is', citedIds: [], citationsValid: false })
    expect(g.pass).toBe(false)
    expect(g.failures).toHaveLength(5)
  })
})
