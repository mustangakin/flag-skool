import { describe, expect, it } from 'vitest'
import { lessonPageSchema } from '@/lib/validations/course'

const LESSON = '11111111-2222-3333-4444-555555555555'
const USER = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee'

const valid = {
  title: 'Welcome',
  content_html: '<p>Hi</p>',
  video_url: '',
  published: true,
  transcript: 'hello',
  resources: [],
}

describe('lessonPageSchema', () => {
  it('accepts a normal page', () => {
    expect(lessonPageSchema.safeParse(valid).success).toBe(true)
  })

  it('trims the title and rejects an empty one', () => {
    expect(lessonPageSchema.parse({ ...valid, title: '  Hi  ' }).title).toBe('Hi')
    expect(lessonPageSchema.safeParse({ ...valid, title: '   ' }).success).toBe(false)
  })

  it('caps the title length', () => {
    expect(lessonPageSchema.safeParse({ ...valid, title: 'x'.repeat(121) }).success).toBe(false)
  })

  it('accepts embeddable video links and uploaded video paths', () => {
    expect(lessonPageSchema.safeParse({ ...valid, video_url: 'https://youtu.be/dQw4w9WgXcQ' }).success).toBe(true)
    expect(
      lessonPageSchema.safeParse({ ...valid, video_url: `${USER}/${LESSON}-1727000000000.mp4` }).success,
    ).toBe(true)
  })

  it('rejects arbitrary video URLs', () => {
    expect(lessonPageSchema.safeParse({ ...valid, video_url: 'javascript:alert(1)' }).success).toBe(false)
    expect(lessonPageSchema.safeParse({ ...valid, video_url: 'https://evil.test/v.mp4' }).success).toBe(false)
  })

  it('normalises resource links to http(s) and rejects other schemes', () => {
    const ok = lessonPageSchema.parse({
      ...valid,
      resources: [{ type: 'link', title: 'Docs', url: 'example.com/docs' }],
    })
    expect(ok.resources?.[0]).toEqual({ type: 'link', title: 'Docs', url: 'https://example.com/docs' })

    const bad = lessonPageSchema.safeParse({
      ...valid,
      resources: [{ type: 'link', title: 'x', url: 'javascript:alert(1)' }],
    })
    expect(bad.success).toBe(false)
  })

  it('only accepts private storage paths for resource files', () => {
    const ok = lessonPageSchema.safeParse({
      ...valid,
      resources: [{ type: 'file', title: 'Slides.pdf', url: `${LESSON}/1727000000000-Slides.pdf` }],
    })
    expect(ok.success).toBe(true)

    const publicUrl = lessonPageSchema.safeParse({
      ...valid,
      resources: [{ type: 'file', title: 'x', url: 'https://cdn.test/x.pdf' }],
    })
    expect(publicUrl.success).toBe(false)
  })

  it('limits the number of resources', () => {
    const many = Array.from({ length: 21 }, (_, i) => ({ type: 'link', title: `r${i}`, url: 'https://a.test' }))
    expect(lessonPageSchema.safeParse({ ...valid, resources: many }).success).toBe(false)
  })
})
