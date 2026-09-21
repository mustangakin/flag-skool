import { describe, expect, test } from 'vitest'
import {
  MAX_ABOUT_MEDIA,
  parseAboutMedia,
  parseVideoUrl,
  videoEmbedUrl,
  videoThumbnail,
} from '@/lib/about-media'

describe('parseVideoUrl', () => {
  test('reads every common YouTube link shape', () => {
    const want = { provider: 'youtube', videoId: 'uEUMVwc4o5U' }
    expect(parseVideoUrl('https://www.youtube.com/watch?v=uEUMVwc4o5U')).toEqual(want)
    expect(parseVideoUrl('https://youtube.com/watch?v=uEUMVwc4o5U&t=42s')).toEqual(want)
    expect(parseVideoUrl('https://youtu.be/uEUMVwc4o5U?si=abc')).toEqual(want)
    expect(parseVideoUrl('https://www.youtube.com/shorts/uEUMVwc4o5U')).toEqual(want)
    expect(parseVideoUrl('https://www.youtube.com/embed/uEUMVwc4o5U')).toEqual(want)
    expect(parseVideoUrl('https://m.youtube.com/watch?v=uEUMVwc4o5U')).toEqual(want)
    expect(parseVideoUrl('  youtu.be/uEUMVwc4o5U  ')).toEqual(want)
  })

  test('reads Vimeo links, keeping the private hash of unlisted videos', () => {
    expect(parseVideoUrl('https://vimeo.com/291933000')).toEqual({ provider: 'vimeo', videoId: '291933000' })
    expect(parseVideoUrl('https://vimeo.com/291933000/a1b2c3d4e5')).toEqual({
      provider: 'vimeo',
      videoId: '291933000',
      hash: 'a1b2c3d4e5',
    })
    expect(parseVideoUrl('https://player.vimeo.com/video/291933000?h=a1b2c3d4e5')).toEqual({
      provider: 'vimeo',
      videoId: '291933000',
      hash: 'a1b2c3d4e5',
    })
  })

  test('reads Loom and Wistia links', () => {
    expect(parseVideoUrl('https://www.loom.com/share/679eefb452f640c3af83e25ce36a695a')).toEqual({
      provider: 'loom',
      videoId: '679eefb452f640c3af83e25ce36a695a',
    })
    expect(parseVideoUrl('https://home.wistia.com/medias/rbsg3da4jd')).toEqual({
      provider: 'wistia',
      videoId: 'rbsg3da4jd',
    })
  })

  test('rejects anything that is not a supported video link', () => {
    expect(parseVideoUrl('')).toBeNull()
    expect(parseVideoUrl('not a url')).toBeNull()
    expect(parseVideoUrl('https://example.com/watch?v=uEUMVwc4o5U')).toBeNull()
    expect(parseVideoUrl('https://www.youtube.com/watch?v=short')).toBeNull()
    expect(parseVideoUrl('https://youtube.com.evil.com/watch?v=uEUMVwc4o5U')).toBeNull()
    expect(parseVideoUrl('javascript:alert(1)')).toBeNull()
  })
})

describe('videoEmbedUrl / videoThumbnail', () => {
  test('builds the embed URL from the stored id, never from a pasted URL', () => {
    expect(videoEmbedUrl({ provider: 'youtube', videoId: 'uEUMVwc4o5U' })).toBe(
      'https://www.youtube-nocookie.com/embed/uEUMVwc4o5U?autoplay=1&rel=0',
    )
    expect(videoEmbedUrl({ provider: 'vimeo', videoId: '291933000', hash: 'a1b2c3d4e5' })).toBe(
      'https://player.vimeo.com/video/291933000?autoplay=1&h=a1b2c3d4e5',
    )
    expect(videoEmbedUrl({ provider: 'loom', videoId: '679eefb452f640c3af83e25ce36a695a' })).toBe(
      'https://www.loom.com/embed/679eefb452f640c3af83e25ce36a695a?autoplay=1',
    )
    expect(videoEmbedUrl({ provider: 'wistia', videoId: 'rbsg3da4jd' })).toBe(
      'https://fast.wistia.net/embed/iframe/rbsg3da4jd?autoPlay=true',
    )
  })

  test('only YouTube has a thumbnail without an API call', () => {
    expect(videoThumbnail({ provider: 'youtube', videoId: 'uEUMVwc4o5U' })).toBe(
      'https://i.ytimg.com/vi/uEUMVwc4o5U/hqdefault.jpg',
    )
    expect(videoThumbnail({ provider: 'vimeo', videoId: '291933000' })).toBeNull()
  })
})

describe('parseAboutMedia', () => {
  test('keeps valid items in order and drops malformed ones', () => {
    const raw = [
      { kind: 'image', url: 'https://x.supabase.co/storage/v1/object/public/community-assets/a.png' },
      { kind: 'video', provider: 'youtube', videoId: 'uEUMVwc4o5U' },
      { kind: 'video', provider: 'youtube', videoId: 'bad id' },
      { kind: 'image', url: 'javascript:alert(1)' },
      { kind: 'gif' },
      'nonsense',
    ]
    expect(parseAboutMedia(raw)).toEqual([raw[0], raw[1]])
  })

  test('treats a missing column as an empty gallery', () => {
    expect(parseAboutMedia(null)).toEqual([])
    expect(parseAboutMedia({})).toEqual([])
  })

  test('never returns more than the gallery limit', () => {
    const many = Array.from({ length: MAX_ABOUT_MEDIA + 3 }, () => ({
      kind: 'video',
      provider: 'youtube',
      videoId: 'uEUMVwc4o5U',
    }))
    expect(parseAboutMedia(many)).toHaveLength(MAX_ABOUT_MEDIA)
  })
})
