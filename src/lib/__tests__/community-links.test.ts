import { describe, expect, it } from 'vitest'
import {
  classroomLinkPath,
  communityLinkHref,
  communityLinksSchema,
  communityLinkSchema,
  isInternalLink,
  MAX_COMMUNITY_LINKS,
  parseCommunityLinks,
} from '../community-links'

describe('communityLinkSchema', () => {
  it('accepts a web link', () => {
    const parsed = communityLinkSchema.safeParse({ emoji: '📣', label: 'Start Here', url: 'https://flagskool.com/start' })
    expect(parsed.success).toBe(true)
  })

  it('accepts a classroom page', () => {
    const parsed = communityLinkSchema.safeParse({ label: 'Lesson 1', url: '/classroom/intro/550e8400' })
    expect(parsed.success).toBe(true)
  })

  it.each(['javascript:alert(1)', 'data:text/html,hi', '//evil.com', '/admin', '/classroom/../x', 'ftp://x.com', ''])(
    'rejects %s',
    (url) => {
      expect(communityLinkSchema.safeParse({ label: 'x', url }).success).toBe(false)
    },
  )

  it('requires a label', () => {
    expect(communityLinkSchema.safeParse({ label: '  ', url: 'https://a.com' }).success).toBe(false)
  })

  it('caps the number of links', () => {
    const links = Array.from({ length: MAX_COMMUNITY_LINKS + 1 }, (_, i) => ({ label: `L${i}`, url: 'https://a.com' }))
    expect(communityLinksSchema.safeParse(links).success).toBe(false)
    expect(communityLinksSchema.safeParse(links.slice(0, MAX_COMMUNITY_LINKS)).success).toBe(true)
  })
})

describe('parseCommunityLinks', () => {
  it('keeps valid links and drops junk', () => {
    expect(
      parseCommunityLinks([
        { label: 'Ok', url: 'https://a.com' },
        { label: 'Bad', url: 'javascript:alert(1)' },
        'nope',
        null,
      ]),
    ).toEqual([{ label: 'Ok', url: 'https://a.com' }])
  })

  it('returns [] for non-arrays', () => {
    expect(parseCommunityLinks(null)).toEqual([])
    expect(parseCommunityLinks({})).toEqual([])
  })
})

describe('link hrefs', () => {
  it('prefixes internal links with the community slug', () => {
    expect(communityLinkHref('flag-skool', '/classroom/intro')).toBe('/flag-skool/classroom/intro')
  })

  it('leaves web links alone', () => {
    expect(communityLinkHref('flag-skool', 'https://a.com/x')).toBe('https://a.com/x')
  })

  it('builds classroom paths', () => {
    expect(classroomLinkPath('intro')).toBe('/classroom/intro')
    expect(classroomLinkPath('intro', 'abc')).toBe('/classroom/intro/abc')
    expect(isInternalLink(classroomLinkPath('intro', 'abc'))).toBe(true)
  })
})
