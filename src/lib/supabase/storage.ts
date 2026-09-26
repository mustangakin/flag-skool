import 'server-only'
import { createAdminClient } from './admin'
import { LESSON_RESOURCE_BUCKET } from './buckets'

const SIGNED_URL_TTL_SECONDS = 60 * 60 * 2

export async function getSignedVideoUrl(storagePath: string): Promise<string | null> {
  const supabase = createAdminClient()
  const { data } = await supabase.storage
    .from('videos')
    .createSignedUrl(storagePath, SIGNED_URL_TTL_SECONDS)
  return data?.signedUrl ?? null
}

/** Short-lived download links for private lesson resource files, keyed by storage path. */
export async function getSignedResourceUrls(paths: string[]): Promise<Record<string, string>> {
  if (paths.length === 0) return {}
  const { data, error } = await createAdminClient()
    .storage.from(LESSON_RESOURCE_BUCKET)
    .createSignedUrls(paths, SIGNED_URL_TTL_SECONDS, { download: true })
  if (error || !data) {
    console.error('[getSignedResourceUrls]', error)
    return {}
  }
  const urls: Record<string, string> = {}
  for (const d of data) {
    if (d.path && d.signedUrl) urls[d.path] = d.signedUrl
  }
  return urls
}
