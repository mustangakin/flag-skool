import { describe, expect, test, vi } from 'vitest'

// The module pulls in the Supabase/Prisma server stack at import time; the
// extension helper under test is pure, so stub the clients out.
vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: vi.fn() }))
vi.mock('@/lib/prisma', () => ({ prisma: {} }))

import { videoExtension } from '@/actions/lessons'

describe('videoExtension', () => {
  test('keeps the extension of a format the browser can play', () => {
    expect(videoExtension('lesson-one.mp4')).toBe('mp4')
    expect(videoExtension('lesson-one.webm')).toBe('webm')
    expect(videoExtension('Screen Recording.mov')).toBe('mov')
    expect(videoExtension('clip.m4v')).toBe('m4v')
  })

  test('is case insensitive, since exports often come back upper case', () => {
    expect(videoExtension('LESSON.MP4')).toBe('mp4')
    expect(videoExtension('IMG_0042.MOV')).toBe('mov')
  })

  test('rejects containers that would upload but never play', () => {
    expect(videoExtension('lesson.mkv')).toBeNull()
    expect(videoExtension('lesson.avi')).toBeNull()
    expect(videoExtension('lesson.wmv')).toBeNull()
    expect(videoExtension('lesson.flv')).toBeNull()
  })

  test('falls back to mp4 when the filename carries no extension', () => {
    expect(videoExtension('lesson')).toBe('mp4')
  })

  test('reads only the final segment of a dotted filename', () => {
    expect(videoExtension('module.1.final cut.mp4')).toBe('mp4')
    expect(videoExtension('module.mp4.mkv')).toBeNull()
  })
})
