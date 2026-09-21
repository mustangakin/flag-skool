import { describe, expect, test } from 'vitest'
import { splitLinks, toSafeLink } from '../links'

describe('toSafeLink', () => {
  test('accepts web addresses, adding https when missing', () => {
    expect(toSafeLink('https://example.com/a?b=1')).toBe('https://example.com/a?b=1')
    expect(toSafeLink('  example.com/page ')).toBe('https://example.com/page')
    expect(toSafeLink('http://example.com')).toBe('http://example.com/')
  })

  test('rejects anything that is not a web page', () => {
    expect(toSafeLink('javascript:alert(1)')).toBeNull()
    expect(toSafeLink('mailto:a@b.co')).toBeNull()
    expect(toSafeLink('not a link')).toBeNull()
    expect(toSafeLink('localhost')).toBeNull()
    expect(toSafeLink('')).toBeNull()
  })
})

describe('splitLinks', () => {
  test('splits text around links', () => {
    expect(splitLinks('See https://example.com/x now')).toEqual([
      { type: 'text', value: 'See ' },
      { type: 'link', value: 'https://example.com/x' },
      { type: 'text', value: ' now' },
    ])
  })

  test('leaves trailing punctuation out of the link', () => {
    expect(splitLinks('Look (https://example.com/a).')).toEqual([
      { type: 'text', value: 'Look (' },
      { type: 'link', value: 'https://example.com/a' },
      { type: 'text', value: ').' },
    ])
  })

  test('returns plain text untouched and never links other schemes', () => {
    expect(splitLinks('no links here')).toEqual([{ type: 'text', value: 'no links here' }])
    expect(splitLinks('javascript:alert(1)')).toEqual([{ type: 'text', value: 'javascript:alert(1)' }])
  })
})
