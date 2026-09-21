import { describe, expect, test } from 'vitest'
import sharp from 'sharp'
import { optimizeImageUpload, UPLOAD_LIMITS } from '../image-upload'

function solidImage(width: number, height: number, format: 'png' | 'jpeg' | 'gif' = 'png') {
  return sharp({ create: { width, height, channels: 3, background: { r: 200, g: 40, b: 40 } } })
    .toFormat(format)
    .toBuffer()
}

describe('optimizeImageUpload', () => {
  test('shrinks a large cover to the cover width and converts it to WebP', async () => {
    const input = await solidImage(4000, 2250)
    const out = await optimizeImageUpload(input, 'cover')

    const meta = await sharp(out.buffer).metadata()
    expect(out.contentType).toBe('image/webp')
    expect(out.ext).toBe('webp')
    expect(meta.format).toBe('webp')
    expect(meta.width).toBe(UPLOAD_LIMITS.cover)
    expect(meta.height).toBe(Math.round((UPLOAD_LIMITS.cover * 2250) / 4000))
  })

  test('crops an icon to a small square', async () => {
    const out = await optimizeImageUpload(await solidImage(1200, 800), 'icon')
    const meta = await sharp(out.buffer).metadata()
    expect(meta.width).toBe(UPLOAD_LIMITS.icon)
    expect(meta.height).toBe(UPLOAD_LIMITS.icon)
  })

  test('allows wider gallery images than covers', async () => {
    const out = await optimizeImageUpload(await solidImage(5000, 3000, 'jpeg'), 'gallery')
    const meta = await sharp(out.buffer).metadata()
    expect(meta.width).toBe(UPLOAD_LIMITS.gallery)
  })

  test('keeps event covers at the Skool event cover width', async () => {
    const out = await optimizeImageUpload(await solidImage(3000, 1545, 'jpeg'), 'event')
    const meta = await sharp(out.buffer).metadata()
    expect(meta.width).toBe(UPLOAD_LIMITS.event)
  })

  test('never enlarges an image that is already small', async () => {
    const out = await optimizeImageUpload(await solidImage(600, 400), 'cover')
    const meta = await sharp(out.buffer).metadata()
    expect(meta.width).toBe(600)
    expect(meta.height).toBe(400)
  })

  test('keeps GIFs untouched so animations still play', async () => {
    const input = await solidImage(900, 600, 'gif')
    const out = await optimizeImageUpload(input, 'gallery')
    expect(out.contentType).toBe('image/gif')
    expect(out.ext).toBe('gif')
    expect(out.buffer.equals(input)).toBe(true)
  })

  test('rejects bytes that are not an image', async () => {
    await expect(optimizeImageUpload(Buffer.from('not an image'), 'cover')).rejects.toThrow()
  })
})
