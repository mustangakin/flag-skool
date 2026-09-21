/**
 * Largest image the server accepts. Vercel rejects request bodies over 4.5 MB,
 * so this stays below that; next.config's serverActions.bodySizeLimit matches it.
 */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024

// Big enough for any gallery image (the server stores at most 1920 wide).
const MAX_SIDE = 2560
const JPEG_QUALITY = 0.9

/**
 * Browser-only: shrink a photo that is too big to upload (e.g. a 6 MB phone
 * photo) to a JPEG under the limit. Small files and GIFs are returned untouched;
 * the server does the real resizing to WebP.
 */
export async function shrinkForUpload(file: File): Promise<File> {
  if (file.size <= MAX_UPLOAD_BYTES || file.type === 'image/gif') return file

  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY))
  if (!blob) return file
  return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' })
}
