import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { giphyUrl, isGif, MAX_POST_MEDIA, mediaSrc, parsePostMedia, postImagePrefix, postVideoPrefix, toPostMedia } from '../post-media'

const COMMUNITY = '550e8400-e29b-41d4-a716-446655440000'
const BASE = 'https://abc.supabase.co'
const original = process.env.NEXT_PUBLIC_SUPABASE_URL

beforeEach(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = BASE
})

afterEach(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = original
})

const own = (name: string) => `${BASE}/storage/v1/object/public/community-assets/${COMMUNITY}/posts/${name}`

describe('postImagePrefix', () => {
  test('points at this community’s post folder in the public assets bucket', () => {
    expect(postImagePrefix(COMMUNITY)).toBe(own(''))
  })

  test('is null when storage is not configured', () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL
    expect(postImagePrefix(COMMUNITY)).toBeNull()
  })
})

describe('toPostMedia', () => {
  test('accepts images uploaded to this community’s post folder, in order', () => {
    const result = toPostMedia([{ kind: 'image', url: own('a.webp') }, { kind: 'image', url: own('b.gif') }], COMMUNITY)
    expect(result).toEqual({
      ok: true,
      media: [
        { kind: 'image', url: own('a.webp') },
        { kind: 'image', url: own('b.gif') },
      ],
    })
  })

  test('accepts no attachments', () => {
    expect(toPostMedia([], COMMUNITY)).toEqual({ ok: true, media: [] })
  })

  test('rejects hot-linked images and another community’s uploads', () => {
    expect(toPostMedia([{ kind: 'image', url: 'https://evil.example/x.png' }], COMMUNITY).ok).toBe(false)
    const otherCommunity = own('a.webp').replace(COMMUNITY, '11111111-1111-1111-1111-111111111111')
    expect(toPostMedia([{ kind: 'image', url: otherCommunity }], COMMUNITY).ok).toBe(false)
  })

  test('rejects path tricks that climb out of the post folder', () => {
    expect(toPostMedia([{ kind: 'image', url: own('../icon-1.webp') }], COMMUNITY).ok).toBe(false)
  })

  test('rejects malformed items and too many attachments', () => {
    expect(toPostMedia([{ kind: 'image' }], COMMUNITY).ok).toBe(false)
    expect(toPostMedia(['nope'], COMMUNITY).ok).toBe(false)
    const tooMany = Array.from({ length: MAX_POST_MEDIA + 1 }, (_, i) => ({ kind: 'image', url: own(`${i}.webp`) }))
    expect(toPostMedia(tooMany, COMMUNITY).ok).toBe(false)
  })
})

describe('parsePostMedia', () => {
  test('reads the stored list and drops anything invalid', () => {
    expect(parsePostMedia([{ kind: 'image', url: own('a.webp') }, { kind: 'image', url: 'not a url' }, 42], null)).toEqual([
      { kind: 'image', url: own('a.webp') },
    ])
  })

  test('falls back to the legacy single image when the list is empty', () => {
    expect(parsePostMedia([], 'https://picsum.photos/400')).toEqual([{ kind: 'image', url: 'https://picsum.photos/400' }])
    expect(parsePostMedia(null, null)).toEqual([])
  })

  test('prefers the list over the legacy image', () => {
    expect(parsePostMedia([{ kind: 'image', url: own('a.webp') }], 'https://picsum.photos/400')).toEqual([
      { kind: 'image', url: own('a.webp') },
    ])
  })
})

describe('isGif', () => {
  test('spots GIFs by file extension, ignoring the query string', () => {
    expect(isGif(own('a.GIF'))).toBe(true)
    expect(isGif(`${own('a.gif')}?v=1`)).toBe(true)
    expect(isGif(own('a.webp'))).toBe(false)
    expect(isGif('not a url')).toBe(false)
  })
})

describe('GIPHY GIFs', () => {
  test('are stored by id and rebuilt as a GIPHY URL', () => {
    expect(toPostMedia([{ kind: 'gif', id: 'l0HlBO7eyXzSZkJri' }], COMMUNITY)).toEqual({
      ok: true,
      media: [{ kind: 'gif', id: 'l0HlBO7eyXzSZkJri' }],
    })
    expect(mediaSrc({ kind: 'gif', id: 'l0HlBO7eyXzSZkJri' })).toBe(giphyUrl('l0HlBO7eyXzSZkJri'))
    expect(giphyUrl('abc123')).toBe('https://media.giphy.com/media/abc123/giphy.gif')
  })

  test('reject ids that could escape the GIPHY path', () => {
    expect(toPostMedia([{ kind: 'gif', id: '../evil' }], COMMUNITY).ok).toBe(false)
    expect(toPostMedia([{ kind: 'gif', id: 'a/b' }], COMMUNITY).ok).toBe(false)
    expect(toPostMedia([{ kind: 'gif' }], COMMUNITY).ok).toBe(false)
    expect(toPostMedia([{ kind: 'gif', id: '' }], COMMUNITY).ok).toBe(false)
  })

  test('mix with uploaded photos, keeping order', () => {
    const media = [{ kind: 'image', url: own('a.webp') }, { kind: 'gif', id: 'abc123' }]
    expect(parsePostMedia(media, null)).toEqual(media)
  })
})

describe('linked videos', () => {
  const youtube = { kind: 'video', provider: 'youtube', videoId: 'dQw4w9WgXcQ' }
  const loom = { kind: 'video', provider: 'loom', videoId: 'a'.repeat(32) }

  test('are stored by provider and id, next to photos and GIFs', () => {
    const media = [{ kind: 'image', url: own('a.webp') }, youtube, { kind: 'gif', id: 'abc123' }, loom]
    expect(toPostMedia(media, COMMUNITY)).toEqual({ ok: true, media })
    expect(parsePostMedia(media, null)).toEqual(media)
  })

  test('keep the private hash of an unlisted Vimeo video', () => {
    const vimeo = { kind: 'video', provider: 'vimeo', videoId: '76979871', hash: 'abc123def' }
    expect(toPostMedia([vimeo], COMMUNITY)).toEqual({ ok: true, media: [vimeo] })
  })

  test('reject unknown hosts and ids that do not match the host', () => {
    expect(toPostMedia([{ kind: 'video', provider: 'evil', videoId: 'dQw4w9WgXcQ' }], COMMUNITY).ok).toBe(false)
    expect(toPostMedia([{ kind: 'video', provider: 'youtube', videoId: '../../x' }], COMMUNITY).ok).toBe(false)
    expect(toPostMedia([{ kind: 'video', provider: 'youtube', url: 'https://youtu.be/dQw4w9WgXcQ' }], COMMUNITY).ok).toBe(false)
  })

  test('drop a stored pasted URL, keeping only what the embed is rebuilt from', () => {
    const stored = [{ ...youtube, url: 'https://evil.example' }]
    expect(parsePostMedia(stored, null)).toEqual([youtube])
  })
})


describe('uploaded videos', () => {
  const clip = (name: string, community = COMMUNITY) => `${BASE}/storage/v1/object/public/post-videos/${community}/${name}`

  test('postVideoPrefix points at this community’s folder in the post-videos bucket', () => {
    expect(postVideoPrefix(COMMUNITY)).toBe(clip(''))
  })

  test('accepts a video uploaded here, with its poster frame', () => {
    const item = { kind: 'clip', url: clip('u-1.mp4'), poster: own('u-1.webp') }
    expect(toPostMedia([item, { kind: 'image', url: own('a.webp') }], COMMUNITY)).toEqual({
      ok: true,
      media: [item, { kind: 'image', url: own('a.webp') }],
    })
  })

  test('a missing poster is stored as null', () => {
    expect(toPostMedia([{ kind: 'clip', url: clip('u-1.mov') }], COMMUNITY)).toEqual({
      ok: true,
      media: [{ kind: 'clip', url: clip('u-1.mov'), poster: null }],
    })
  })

  test.each([
    ['another community', clip('u-1.mp4', '00000000-0000-0000-0000-000000000000')],
    ['the image bucket', own('u-1.mp4')],
    ['a subfolder', clip('x/u-1.mp4')],
    ['a format that won’t play', clip('u-1.avi')],
    ['another site', 'https://evil.example/u-1.mp4'],
  ])('rejects a video from %s', (_, url) => {
    expect(toPostMedia([{ kind: 'clip', url, poster: null }], COMMUNITY).ok).toBe(false)
  })

  test('rejects a poster that was not uploaded here', () => {
    const item = { kind: 'clip', url: clip('u-1.mp4'), poster: 'https://evil.example/p.png' }
    expect(toPostMedia([item], COMMUNITY).ok).toBe(false)
  })

  test('reading stored media keeps the video and its poster', () => {
    const item = { kind: 'clip', url: clip('u-1.webm'), poster: own('p.webp') }
    expect(parsePostMedia([item], null)).toEqual([item])
  })
})
