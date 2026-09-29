/**
 * Creates the Supabase Storage buckets the app writes to.
 *
 *   npx tsx scripts/ensure-buckets.ts            # report what exists / is missing
 *   npx tsx scripts/ensure-buckets.ts --apply    # create the missing ones
 *
 * Only `videos` existed in the audited project, so every course cover, community
 * icon and banner upload was failing against a bucket that wasn't there.
 *
 * The image buckets are PUBLIC on purpose: the code serves them through
 * `getPublicUrl()`, and every write goes through the service-role admin client,
 * which bypasses RLS. So they need no storage policy. Lesson videos are the
 * opposite — private, read back through time-limited signed URLs (see
 * `src/lib/supabase/storage.ts`), because they're the paid content.
 *
 * Idempotent: an existing bucket is left alone rather than reconfigured, so this
 * never silently widens access on a bucket someone tightened by hand.
 */
import * as dotenv from 'dotenv'
dotenv.config({ path: '.env.local' })
dotenv.config({ path: '.env' })

import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Check .env.local')
  process.exit(1)
}

const MB = 1024 * 1024
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif']

type BucketSpec = {
  id: string
  public: boolean
  fileSizeLimit: number | null
  allowedMimeTypes: string[] | null
  usedBy: string
}

/**
 * Image limits are set per bucket because the project-wide limit is generous
 * enough for video. 4 MB on the Server-Action-backed uploads keeps them under
 * Vercel's 4.5 MB request body cap — those files are POSTed to our own server,
 * unlike videos, which go straight to Storage over a signed URL.
 */
const BUCKETS: BucketSpec[] = [
  {
    id: 'videos',
    public: false,
    fileSizeLimit: null, // inherits the project limit; lesson videos are large
    allowedMimeTypes: null,
    usedBy: 'lesson videos (signed upload + signed playback)',
  },
  {
    id: 'thumbnails',
    public: true,
    fileSizeLimit: 4 * MB,
    allowedMimeTypes: IMAGE_TYPES,
    usedBy: 'course cover images + images inside lesson pages',
  },
  {
    id: 'community-assets',
    public: true,
    fileSizeLimit: 4 * MB,
    allowedMimeTypes: IMAGE_TYPES,
    usedBy: 'community icon + banner',
  },
  {
    // Uploaded straight from the browser over a signed URL, so it can go past
    // Vercel's body cap; this bucket limit is the real server-side guard.
    id: 'post-videos',
    public: true,
    fileSizeLimit: 50 * MB, // MAX_POST_VIDEO_BYTES in src/lib/post-media.ts
    allowedMimeTypes: ['video/mp4', 'video/x-m4v', 'video/webm', 'video/quicktime'],
    usedBy: 'videos members attach to feed posts',
  },
  {
    // Private: paid course material. Uploaded over a signed URL, downloaded
    // through signed URLs (src/lib/supabase/storage.ts). No MIME allowlist —
    // admins attach PDFs, sheets, zips, etc.
    id: 'lesson-resources',
    public: false,
    fileSizeLimit: 25 * MB, // MAX_RESOURCE_BYTES in src/lib/supabase/buckets.ts
    allowedMimeTypes: null,
    usedBy: 'lesson resource files (signed upload + signed download)',
  },
  {
    id: 'avatars',
    public: true,
    fileSizeLimit: 2 * MB,
    allowedMimeTypes: IMAGE_TYPES,
    usedBy: 'member profile pictures',
  },
]

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
})

async function main(): Promise<void> {
  const apply = process.argv.includes('--apply')

  const { data: existing, error } = await supabase.storage.listBuckets()
  if (error) {
    console.error(`Could not list buckets: ${error.message}`)
    process.exit(1)
  }
  const existingIds = new Set(existing.map((b) => b.id))

  console.log(`Project: ${SUPABASE_URL}`)
  console.log(`${existing.length} bucket(s) present: ${[...existingIds].join(', ') || '(none)'}\n`)

  const missing = BUCKETS.filter((b) => !existingIds.has(b.id))

  for (const spec of BUCKETS) {
    const state = existingIds.has(spec.id) ? 'ok' : 'MISSING'
    const access = spec.public ? 'public' : 'private'
    const limit = spec.fileSizeLimit ? `${spec.fileSizeLimit / MB} MB` : 'project limit'
    console.log(`  [${state}] ${spec.id} — ${access}, ${limit} — ${spec.usedBy}`)
  }

  if (missing.length === 0) {
    console.log('\n✅ Nothing to create.')
    return
  }

  if (!apply) {
    console.log(`\n${missing.length} bucket(s) missing. Re-run with --apply to create them.`)
    return
  }

  console.log('')
  for (const spec of missing) {
    const { error: createError } = await supabase.storage.createBucket(spec.id, {
      public: spec.public,
      fileSizeLimit: spec.fileSizeLimit ?? undefined,
      allowedMimeTypes: spec.allowedMimeTypes ?? undefined,
    })
    if (createError) {
      console.error(`  ✗ ${spec.id}: ${createError.message}`)
      process.exitCode = 1
      continue
    }
    console.log(`  ✓ created ${spec.id}`)
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
