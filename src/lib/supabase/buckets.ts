/** Storage buckets the classroom writes to. Provisioned by scripts/ensure-buckets.ts. */

/** Public: images embedded in lesson pages (the saved HTML keeps the URL). */
export const LESSON_IMAGE_BUCKET = 'thumbnails'

/** Private: downloadable lesson resources, served through signed URLs only. */
export const LESSON_RESOURCE_BUCKET = 'lesson-resources'

/** Largest resource file an admin can attach; the bucket enforces the same limit. */
export const MAX_RESOURCE_BYTES = 25 * 1024 * 1024
