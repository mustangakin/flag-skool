import { describe, expect, test } from 'vitest'
import { excerpt } from '@/lib/utils'

describe('excerpt', () => {
  test('returns short text unchanged, with no ellipsis', () => {
    expect(excerpt('Short post body.')).toBe('Short post body.')
  })

  test('collapses newlines and runs of whitespace into single spaces', () => {
    expect(excerpt('line one\n\nline  two\ttabbed')).toBe('line one line two tabbed')
  })

  test('trims surrounding whitespace', () => {
    expect(excerpt('   padded   ')).toBe('padded')
  })

  test('cuts on a word boundary and appends an ellipsis', () => {
    const result = excerpt('alpha bravo charlie delta echo foxtrot', 20)

    expect(result.endsWith('…')).toBe(true)
    expect(result).toBe('alpha bravo charlie…')
  })

  test('hard-cuts when a single word runs past the limit', () => {
    // No space late enough to break on, so it must not fall back to a stub.
    const result = excerpt('a' + 'b'.repeat(40), 10)

    expect(result).toBe('abbbbbbbbb…')
  })

  test('keeps text that is exactly at the limit intact', () => {
    expect(excerpt('1234567890', 10)).toBe('1234567890')
  })
})
