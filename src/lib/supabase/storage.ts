import 'server-only'
import { createAdminClient } from './admin'

export async function getSignedVideoUrl(storagePath: string): Promise<string | null> {
  const supabase = createAdminClient()
  const { data } = await supabase.storage
    .from('videos')
    .createSignedUrl(storagePath, 60 * 60 * 2)
  return data?.signedUrl ?? null
}
