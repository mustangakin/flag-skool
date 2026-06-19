/**
 * Seed script — creates demo creator, 3 published courses, and uploads a sample video.
 * Safe to re-run: all operations are idempotent (upsert / skip-if-exists).
 *
 * Usage:
 *   npx prisma db seed
 */

import * as dotenv from 'dotenv'
dotenv.config({ path: '.env.local' })

import WebSocket from 'ws'
import { createClient } from '@supabase/supabase-js'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!
const DATABASE_URL = process.env.DATABASE_URL!

if (!SUPABASE_URL || !SERVICE_ROLE_KEY || !DATABASE_URL) {
  console.error('Missing required env vars. Check .env.local')
  process.exit(1)
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
  // Node.js 20 has no native WebSocket — provide ws package explicitly
  realtime: { transport: WebSocket as unknown as typeof WebSocket },
})

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: DATABASE_URL }),
})

// ---------------------------------------------------------------------------
// Course data
// ---------------------------------------------------------------------------

const DEMO_VIDEO_PATH = 'demo/sample-lesson.mp4'
const DEMO_VIDEO_URL = 'https://www.w3schools.com/html/mov_bbb.mp4'

const COURSES = [
  {
    title: 'Photography for Beginners',
    slug: 'photography-for-beginners',
    description:
      'Master composition, light, and editing to take stunning photos with any camera — from smartphone to DSLR. Learn the techniques used by professional African photographers.',
    price_ngn: 1_500_000, // ₦15,000 stored in kobo per architecture rule
    category: 'Photography',
    modules: [
      {
        title: 'Getting Started',
        lessons: [
          { title: 'Your First Shot', preview: true },
          { title: 'Understanding Light', preview: false },
          { title: 'Composition Basics', preview: false },
        ],
      },
      {
        title: 'Core Skills',
        lessons: [
          { title: 'The Exposure Triangle', preview: false },
          { title: 'Editing Your Photos', preview: false },
        ],
      },
    ],
  },
  {
    title: 'African Music Production',
    slug: 'african-music-production',
    description:
      'Create authentic Afrobeats, Highlife, and Amapiano tracks using professional DAW techniques. From drum programming to mixing, build your sound from scratch.',
    price_ngn: 2_500_000, // ₦25,000
    category: 'Music',
    modules: [
      {
        title: 'Studio Setup',
        lessons: [
          { title: 'DAW Basics', preview: true },
          { title: 'Drum Programming', preview: false },
        ],
      },
      {
        title: 'Sound Design',
        lessons: [
          { title: 'Afrobeats Basslines', preview: false },
          { title: 'Melodic Layers', preview: false },
          { title: 'Mixing Your Track', preview: false },
        ],
      },
    ],
  },
  {
    title: 'Web Design Masterclass',
    slug: 'web-design-masterclass',
    description:
      'Design and build beautiful, responsive websites that convert visitors into customers. Covers typography, color theory, Tailwind CSS, and real-world project walkthroughs.',
    price_ngn: 2_000_000, // ₦20,000
    category: 'Design',
    modules: [
      {
        title: 'Design Fundamentals',
        lessons: [
          { title: 'Color Theory for the Web', preview: true },
          { title: 'Typography That Works', preview: false },
          { title: 'Layout and Grid Systems', preview: false },
        ],
      },
      {
        title: 'Building It',
        lessons: [
          { title: 'HTML & CSS Essentials', preview: false },
          { title: 'Responsive Design', preview: false },
        ],
      },
    ],
  },
]

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function seed() {
  console.log('🌱 Starting seed...\n')

  // Step 1 — Demo creator user
  console.log('Step 1: Creating demo creator user...')
  const { data: listData, error: listError } = await supabase.auth.admin.listUsers()
  if (listError) throw new Error(`listUsers failed: ${listError.message}`)

  let creatorId = listData.users.find((u) => u.email === 'creator@flagschool.demo')?.id

  if (creatorId) {
    console.log(`  ✓ Creator already exists: ${creatorId}`)
  } else {
    const { data: newUser, error: createError } = await supabase.auth.admin.createUser({
      email: 'creator@flagschool.demo',
      password: 'DemoPass123!',
      email_confirm: true,
    })
    if (createError) throw new Error(`createUser failed: ${createError.message}`)
    creatorId = newUser.user!.id
    console.log(`  ✓ Created creator: ${creatorId}`)
  }

  // Step 2 — Creator profile
  console.log('Step 2: Upserting creator profile...')
  await prisma.profile.upsert({
    where: { id: creatorId },
    update: { role: 'creator', full_name: 'Mustang Flag' },
    create: { id: creatorId, role: 'creator', full_name: 'Mustang Flag' },
  })
  console.log('  ✓ Profile ready')

  // Step 3 — Upload demo video (skip if already present)
  console.log('Step 3: Checking demo video in Supabase Storage...')

  // Ensure the videos bucket exists (private — signed URLs used for access)
  const { data: buckets } = await supabase.storage.listBuckets()
  const bucketExists = buckets?.some((b) => b.name === 'videos')
  if (!bucketExists) {
    const { error: bucketError } = await supabase.storage.createBucket('videos', { public: false })
    if (bucketError) throw new Error(`Failed to create videos bucket: ${bucketError.message}`)
    console.log('  ✓ Created videos storage bucket')
  } else {
    console.log('  ✓ Videos bucket already exists')
  }

  const { data: existingFiles } = await supabase.storage.from('videos').list('demo')
  const videoExists = existingFiles?.some((f) => f.name === 'sample-lesson.mp4')

  if (videoExists) {
    console.log('  ✓ Demo video already uploaded')
  } else {
    console.log(`  Downloading sample video from ${DEMO_VIDEO_URL}...`)
    const res = await fetch(DEMO_VIDEO_URL)
    if (!res.ok) throw new Error(`Failed to fetch demo video: ${res.status}`)
    const buffer = await res.arrayBuffer()

    const { error: uploadError } = await supabase.storage
      .from('videos')
      .upload(DEMO_VIDEO_PATH, Buffer.from(buffer), {
        contentType: 'video/mp4',
        upsert: true,
      })
    if (uploadError) throw new Error(`Upload failed: ${uploadError.message}`)
    console.log(`  ✓ Uploaded demo video to ${DEMO_VIDEO_PATH}`)
  }

  // Step 4 — Courses, modules, lessons
  console.log('Step 4: Creating courses...')

  for (const courseData of COURSES) {
    const course = await prisma.course.upsert({
      where: { slug: courseData.slug },
      update: {
        title: courseData.title,
        description: courseData.description,
        price_ngn: courseData.price_ngn,
        category: courseData.category,
        status: 'published',
      },
      create: {
        creator_id: creatorId,
        title: courseData.title,
        slug: courseData.slug,
        description: courseData.description,
        price_ngn: courseData.price_ngn,
        category: courseData.category,
        status: 'published',
      },
    })

    console.log(`  ✓ Course: ${course.title}`)

    // Wipe existing modules so re-runs stay clean
    await prisma.module.deleteMany({ where: { course_id: course.id } })

    for (let mi = 0; mi < courseData.modules.length; mi++) {
      const moduleData = courseData.modules[mi]
      const module = await prisma.module.create({
        data: {
          course_id: course.id,
          title: moduleData.title,
          sort_order: mi,
        },
      })

      for (let li = 0; li < moduleData.lessons.length; li++) {
        const lessonData = moduleData.lessons[li]
        await prisma.lesson.create({
          data: {
            module_id: module.id,
            title: lessonData.title,
            video_storage_path: DEMO_VIDEO_PATH,
            duration_seconds: 9, // the w3schools sample is ~9 seconds
            sort_order: li,
            is_preview: lessonData.preview,
          },
        })
      }

      console.log(`    Module "${moduleData.title}" — ${moduleData.lessons.length} lessons`)
    }
  }

  console.log('\n✅ Seed complete!')
  console.log('\nDemo creator login:')
  console.log('  Email:    creator@flagschool.demo')
  console.log('  Password: DemoPass123!')
  console.log('\nCourses created:')
  COURSES.forEach((c) => {
    console.log(`  /courses/${c.slug}`)
  })
}

seed()
  .catch((e) => {
    console.error('\n❌ Seed failed:', e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
