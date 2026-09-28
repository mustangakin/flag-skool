import { describe, expect, it } from 'vitest'
import { metaDescription, jsonLdString } from '../seo'

describe('metaDescription', () => {
  it('returns the fallback when the text is empty or missing', () => {
    expect(metaDescription(null, 'Fallback')).toBe('Fallback')
    expect(metaDescription('   ', 'Fallback')).toBe('Fallback')
  })

  it('collapses whitespace and strips markdown-ish symbols', () => {
    expect(metaDescription('Learn **AI**\n\n  with   us #today', 'x')).toBe('Learn AI with us today')
  })

  it('keeps short text as-is', () => {
    expect(metaDescription('A short line.', 'x')).toBe('A short line.')
  })

  it('cuts long text on a word boundary and adds an ellipsis within the limit', () => {
    const long = 'word '.repeat(60)
    const out = metaDescription(long, 'x')
    expect(out.length).toBeLessThanOrEqual(155)
    expect(out.endsWith('…')).toBe(true)
    expect(out).not.toMatch(/\s…$/)
  })
})

describe('jsonLdString', () => {
  it('escapes < so the payload cannot close its script tag', () => {
    const out = jsonLdString({ name: '</script><script>alert(1)</script>' })
    expect(out).not.toContain('<')
    expect(JSON.parse(out).name).toBe('</script><script>alert(1)</script>')
  })
})
