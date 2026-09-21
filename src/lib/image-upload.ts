import sharp from 'sharp'

export type UploadKind = 'icon' | 'cover' | 'gallery' | 'event'

/** Largest width (icons: square side) we store per kind, in pixels. */
export const UPLOAD_LIMITS: Record<UploadKind, number> = {
  icon: 256,
  cover: 1280,
  gallery: 1920,
  // Skool's event cover size is 1460 × 752.
  event: 1460,
}

const WEBP_QUALITY = 82

export type OptimizedImage = { buffer: Buffer; contentType: string; ext: string }

/**
 * Shrink an uploaded image to the size it is actually shown at and convert it
 * to WebP, so a 5 MB phone photo becomes a ~100 KB file that loads instantly.
 * GIFs are kept as-is so animations survive. Throws on bytes that aren't an image.
 */
export async function optimizeImageUpload(input: Buffer, kind: UploadKind): Promise<OptimizedImage> {
  const { format } = await sharp(input).metadata()
  if (format === 'gif') return { buffer: input, contentType: 'image/gif', ext: 'gif' }

  const size = UPLOAD_LIMITS[kind]
  // rotate() applies the phone's EXIF orientation before the metadata is dropped.
  const pipeline = sharp(input).rotate()
  const resized =
    kind === 'icon'
      ? pipeline.resize(size, size, { fit: 'cover' })
      : pipeline.resize({ width: size, withoutEnlargement: true })

  const buffer = await resized.webp({ quality: WEBP_QUALITY }).toBuffer()
  return { buffer, contentType: 'image/webp', ext: 'webp' }
}
