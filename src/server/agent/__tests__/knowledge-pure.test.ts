import { describe, expect, test } from 'vitest'
import { chunkText, htmlToText, toPrefixOrQuery } from '@/server/agent/knowledge/chunk'
import { resolveScope, type ScopeCourse } from '@/server/agent/knowledge/scope'

describe('htmlToText', () => {
  test('keeps block structure and list markers, drops tags and scripts', () => {
    const html = '<h2>Payouts</h2><p>Connect your bank&nbsp;account.</p><ul><li>Open settings</li><li>Pick a bank</li></ul><script>x()</script>'
    expect(htmlToText(html)).toBe('Payouts\nConnect your bank account.\n\n- Open settings\n- Pick a bank')
  })

  test('handles empty input', () => {
    expect(htmlToText(null)).toBe('')
  })
})

describe('chunkText', () => {
  test('returns short text as one chunk', () => {
    expect(chunkText('hello world')).toEqual(['hello world'])
  })

  test('splits long text under the limit, on paragraph boundaries, with overlap', () => {
    const para = 'Sentence about payouts. '.repeat(40).trim()
    const text = [para, para, para].join('\n\n')
    const chunks = chunkText(text, 1200)
    expect(chunks.length).toBeGreaterThan(2)
    for (const c of chunks) expect(c.length).toBeLessThanOrEqual(1200)
    expect(chunks.join(' ')).toContain('Sentence about payouts.')
  })
})

describe('toPrefixOrQuery', () => {
  test('builds a safe OR prefix query', () => {
    expect(toPrefixOrQuery("How do I connect payouts? It's urgent!")).toBe(
      'how:* | do:* | connect:* | payouts:* | it:* | urgent:*',
    )
  })

  test('strips anything that could break to_tsquery', () => {
    expect(toPrefixOrQuery("a & b | c ' ) ( : *")).toBeNull()
  })
})

describe('resolveScope', () => {
  const courses: ScopeCourse[] = [
    { id: 'open', title: 'Start here', slug: 'start', accessType: 'open', unlockLevel: 1, unlockAfterDays: null },
    { id: 'lvl3', title: 'Advanced', slug: 'adv', accessType: 'level', unlockLevel: 3, unlockAfterDays: null },
    { id: 'buy', title: 'Masterclass', slug: 'mc', accessType: 'buy', unlockLevel: 1, unlockAfterDays: null },
  ]
  const viewer = { memberLevel: 4, daysSinceJoined: 30, enrolledCourseIds: new Set(['buy']), isAdmin: false }

  test('private answers use the asker’s own access', () => {
    expect(resolveScope(courses, viewer, 'private').allowedCourseIds).toEqual(['open', 'lvl3', 'buy'])
  })

  test('public answers only use what a new level-1 member can open', () => {
    const scope = resolveScope(courses, viewer, 'public')
    expect(scope.allowedCourseIds).toEqual(['open'])
    expect(scope.locked.map((l) => l.reason)).toEqual(['Unlocks at level 3', 'Purchase to unlock'])
  })
})
