/**
 * Demo/population seed — DB-ONLY (pure Prisma, no Supabase REST), so it runs in
 * restricted environments. Fills the Flag Skool community with ~100 fake members
 * plus posts, comments, likes (with points/level derived consistently), and events
 * so every page shows the full experience.
 *
 * Idempotent: wipes all non-creator content + profiles, then recreates. Intended
 * for the DEV/DEMO database only.
 *
 *   npx tsx prisma/seed-demo.ts
 */
import * as dotenv from 'dotenv'
dotenv.config({ path: '.env.local' })
dotenv.config({ path: '.env' })

import { randomUUID } from 'crypto'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { computeLevel } from '../src/lib/gamification'

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) })

// ---- deterministic PRNG so re-runs are stable ------------------------------
function mulberry32(seed: number) {
  return function () {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rand = mulberry32(42)
const pick = <T,>(arr: T[]): T => arr[Math.floor(rand() * arr.length)]
const int = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1))
const daysAgo = (d: number) => new Date(Date.now() - d * 24 * 60 * 60 * 1000)
const minsAgo = (m: number) => new Date(Date.now() - m * 60 * 1000)

// deterministic UUID for demo member i (recognizable de3… prefix)
const demoId = (i: number) => `de300000-0000-4000-8000-${String(i).padStart(12, '0')}`

// ---- fake data pools -------------------------------------------------------
const FIRST = ['Amara','Kwame','Chidi','Zainab','Tunde','Ngozi','Emeka','Fatima','Kofi','Aisha','Sipho','Lerato','Yusuf','Blessing','Chukwu','Adaeze','Musa','Thandiwe','Obi','Halima','Femi','Nomsa','Ibrahim','Chiamaka','Kelechi','Ayanda','Segun','Folake','David','Grace','Daniel','Sarah','John','Mary','Peter','Ruth','Samuel','Esther','Michael','Joy','Victor','Faith','Emmanuel','Precious','Bright','Gift','Success','Divine','Wisdom','Favour']
const LAST = ['Okafor','Mensah','Ndlovu','Adeyemi','Okonkwo','Mwangi','Abubakar','Nwosu','Osei','Dlamini','Bello','Eze','Achebe','Mutua','Diallo','Kamau','Ibrahim','Oyelaran','Solarin','Balogun','Adebayo','Chukwuma','Nkemdirim','Owusu','Afolabi','MABena','Sesay','Kagwe','Uche','Obi']
const BIOS = ['Building in public. Learning every day.','AI engineer & founder. Turning ideas into products.','Content creator helping Africans win online.','Freelance designer. Coffee-powered.','Growth marketer. Ex-agency, now solo.','Student, builder, dreamer.','Helping small businesses go digital.','Photographer and storyteller.','Community builder. Always shipping.','Software dev focused on fintech for Africa.','No-code enthusiast building tools.','Writer, podcaster, lifelong learner.','','Product manager who loves a good roadmap.','Aspiring entrepreneur. Here to level up.']
const LOCATIONS = ['Lagos, Nigeria','Nairobi, Kenya','Accra, Ghana','Johannesburg, SA','Cairo, Egypt','Kampala, Uganda','Kigali, Rwanda','Dar es Salaam','Abuja, Nigeria','Cape Town, SA','',null,'Remote','Kumasi, Ghana','Mombasa, Kenya']
const AVATAR_STYLES = ['avataaars','personas','notionists','thumbs','adventurer','lorelei']
const avatarUrl = (seed: string) => `https://api.dicebear.com/9.x/${pick(AVATAR_STYLES)}/png?seed=${encodeURIComponent(seed)}&size=200`
const photoUrl = (seed: string) => `https://picsum.photos/seed/${encodeURIComponent(seed)}/640/400`

const POST_TITLES = ['Must Read for Anyone Starting Out','How I landed my first client in 2 weeks','Website','The mistake that kept me stuck at $0','New drop: my full workflow','Claude Code understands your entire codebase','Hiring appointment setters','1% QA call happening now','Why your offer isn\'t selling','3-day challenge recap','What I wish I knew earlier','From free to paid: the exact steps','Start here 👇','Wins from this week','Question about pricing','Resource: my favorite tools','Behind the scenes of my last launch','How to stay consistent']
const POST_BODIES = [
  "Hey everyone 👋 I want to make sure you're truly using what's inside the Classroom here — it isn't just theoretical content. It's the proven starting point.",
  "This is why people are moving fast. Instead of searching through dozens of files manually, you can understand your entire structure in seconds.",
  "Nobody reads your website. They judge it. Here's what actually happens when someone lands on your homepage: they glance for a few seconds.",
  "Been quiet for a bit but wanted to share a big win. Closed my first paid client this week using the exact framework from the course. 🎉",
  "Quick question for the group — how are you all handling pricing for retainer clients? Trying to find the sweet spot.",
  "Dropping my full tool stack below. These have saved me hundreds of hours this year. What would you add?",
  "The biggest unlock for me was consistency. Showing up every day, even when it's boring, compounds faster than you think.",
  "Just finished the AI Foundations module and my mind is blown. If you're on the fence, start here.",
]
const CATEGORY_SLUGS = ['general','wins','questions','resources']

async function main() {
  console.log('🌱 Demo seed starting...')

  const community = await prisma.community.findUniqueOrThrow({ where: { slug: 'flag-skool' } })
  const creator = await prisma.profile.findFirstOrThrow({ where: { role: { in: ['creator', 'admin'] } }, orderBy: { created_at: 'asc' } })
  const categories = await prisma.postCategory.findMany({ where: { community_id: community.id } })
  const catBySlug = new Map(categories.map((c) => [c.slug, c]))

  // ---- teardown (demo content only; real accounts untouched) --------------
  console.log('  wiping previous demo content...')
  const demoIds = Array.from({ length: 100 }, (_, i) => demoId(i))
  await prisma.like.deleteMany({})
  await prisma.comment.deleteMany({})
  await prisma.post.deleteMany({})
  await prisma.notification.deleteMany({})
  await prisma.follow.deleteMany({})
  await prisma.chatMessage.deleteMany({})
  await prisma.chatThread.deleteMany({})
  await prisma.event.deleteMany({})
  // Only remove the deterministic demo members (de3… ids) — leaves the creator
  // and any real test-signup accounts (which may have payments/enrollments) alone.
  await prisma.membership.deleteMany({ where: { user_id: { in: demoIds } } })
  await prisma.profile.deleteMany({ where: { id: { in: demoIds } } })

  // ---- community cover + gallery -----------------------------------------
  await prisma.community.update({
    where: { id: community.id },
    data: {
      cover_image_path: photoUrl('flag-skool-cover'),
      gallery_media: [
        { kind: 'image', path: photoUrl('gallery-1') },
        { kind: 'image', path: photoUrl('gallery-2') },
        { kind: 'image', path: photoUrl('gallery-3') },
        { kind: 'image', path: photoUrl('gallery-4') },
      ],
      description:
        'Learn to build and grow with African creators. Courses, community, and live sessions in one place — from first idea to first paying customer.',
      // Community-relative paths (src/lib/community-links.ts); flagschool.com is a parked domain.
      links: [
        { emoji: '📣', label: 'Start Here', url: '/about' },
        { emoji: '⚡', label: 'Fast-Track Your Success', url: '/classroom' },
      ],
    },
  })

  // a couple of course thumbnails
  const courses = await prisma.course.findMany({ where: { community_id: community.id }, take: 3 })
  for (const c of courses) {
    await prisma.course.update({ where: { id: c.id }, data: { thumbnail_url: photoUrl(`course-${c.slug}`) } })
  }

  const chunk = <T,>(arr: T[], size: number): T[][] => {
    const out: T[][] = []
    for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size))
    return out
  }

  // ==== build everything in memory, then bulk-insert (FK-safe order) ========
  console.log('  building rows...')
  const pointsByAuthor = new Map<string, number>()
  const addPoint = (authorId: string, liker: string) => {
    if (authorId !== liker) pointsByAuthor.set(authorId, (pointsByAuthor.get(authorId) ?? 0) + 1)
  }

  // --- members ---
  const usedHandles = new Set<string>([creator.handle ?? 'mustang-flag'])
  const memberIds: string[] = [creator.id]
  const profileRows: import('@prisma/client').Prisma.ProfileCreateManyInput[] = []
  const membershipRows: import('@prisma/client').Prisma.MembershipCreateManyInput[] = []
  for (let i = 0; i < 100; i++) {
    const name = `${pick(FIRST)} ${pick(LAST)}`
    let handle = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    while (usedHandles.has(handle)) handle = `${handle}-${int(10, 9999)}`
    usedHandles.add(handle)
    const id = demoId(i)
    const online = rand() < 0.18
    profileRows.push({
      id,
      full_name: name,
      handle,
      role: 'student',
      avatar_url: avatarUrl(handle),
      bio: pick(BIOS) || null,
      location: pick(LOCATIONS),
      online_visible: true,
      last_seen_at: online ? minsAgo(int(0, 4)) : daysAgo(int(1, 40)),
      timezone: 'Africa/Lagos',
    })
    membershipRows.push({ community_id: community.id, user_id: id, status: 'active', joined_at: daysAgo(int(1, 540)) })
    memberIds.push(id)
  }

  // --- posts (pre-generated ids) ---
  type PostMeta = { id: string; authorId: string; categoryId: string | null; title: string | null; body: string; pinned: boolean; created: Date; img: string | null }
  const posts: PostMeta[] = []
  for (let i = 0; i < 3; i++) {
    const created = daysAgo(int(30, 120))
    posts.push({ id: randomUUID(), authorId: creator.id, categoryId: catBySlug.get('announcements')?.id ?? null, title: pick(POST_TITLES), body: pick(POST_BODIES), pinned: true, created, img: rand() < 0.5 ? photoUrl(`post-pin-${i}`) : null })
  }
  for (let i = 0; i < 50; i++) {
    posts.push({ id: randomUUID(), authorId: pick(memberIds), categoryId: catBySlug.get(pick(CATEGORY_SLUGS))?.id ?? null, title: rand() < 0.8 ? pick(POST_TITLES) : null, body: pick(POST_BODIES), pinned: false, created: daysAgo(int(0, 90)), img: rand() < 0.35 ? photoUrl(`post-${i}`) : null })
  }

  // --- comments (pre-generated ids) ---
  type CommentMeta = { id: string; postId: string; authorId: string; parentId: string | null; created: Date }
  const comments: CommentMeta[] = []
  const commentsByPost = new Map<string, CommentMeta[]>()
  const COMMENT_BODIES = ['This is gold, thank you! 🙏','Exactly what I needed today.','Congrats on the win! 🎉','How long did this take you?','Saving this for later.','Great breakdown.','Following your journey — keep going!','Can you share more on step 2?','💯','This changed how I think about it.']
  for (let i = 0; i < 220; i++) {
    const post = pick(posts)
    const existing = commentsByPost.get(post.id) ?? []
    const parentId = existing.length > 0 && rand() < 0.3 ? pick(existing).id : null
    const c: CommentMeta = { id: randomUUID(), postId: post.id, authorId: pick(memberIds), parentId, created: daysAgo(int(0, 60)) }
    comments.push(c)
    existing.push(c)
    commentsByPost.set(post.id, existing)
  }

  // --- likes (drive points) ---
  const likeRows: import('@prisma/client').Prisma.LikeCreateManyInput[] = []
  const postLikeCount = new Map<string, number>()
  const commentLikeCount = new Map<string, number>()
  for (const post of posts) {
    const likers = new Set<string>()
    const n = int(0, 45)
    for (let k = 0; k < n; k++) likers.add(pick(memberIds))
    likers.delete(post.authorId)
    for (const liker of likers) {
      likeRows.push({ user_id: liker, post_id: post.id, created_at: daysAgo(int(0, 60)) })
      addPoint(post.authorId, liker)
    }
    postLikeCount.set(post.id, likers.size)
  }
  for (const c of comments) {
    const likers = new Set<string>()
    const n = int(0, 12)
    for (let k = 0; k < n; k++) likers.add(pick(memberIds))
    likers.delete(c.authorId)
    for (const liker of likers) {
      likeRows.push({ user_id: liker, comment_id: c.id, created_at: daysAgo(int(0, 60)) })
      addPoint(c.authorId, liker)
    }
    commentLikeCount.set(c.id, likers.size)
  }

  // finalize denormalized fields
  for (const row of profileRows) {
    const points = pointsByAuthor.get(row.id as string) ?? 0
    row.points = points
    row.level = computeLevel(points)
  }
  const creatorPoints = pointsByAuthor.get(creator.id) ?? 0

  const postRows: import('@prisma/client').Prisma.PostCreateManyInput[] = posts.map((p) => {
    const cCount = (commentsByPost.get(p.id) ?? []).length
    return {
      id: p.id,
      community_id: community.id,
      author_id: p.authorId,
      category_id: p.categoryId,
      title: p.title,
      body: p.body,
      is_pinned: p.pinned,
      pinned_at: p.pinned ? p.created : null,
      like_count: postLikeCount.get(p.id) ?? 0,
      comment_count: cCount,
      created_at: p.created,
      last_activity_at: cCount > 0 ? daysAgo(int(0, 20)) : p.created,
      attachment_path: p.img,
      attachment_kind: p.img ? 'image' : null,
    }
  })
  const commentRows: import('@prisma/client').Prisma.CommentCreateManyInput[] = comments.map((c) => ({
    id: c.id,
    post_id: c.postId,
    author_id: c.authorId,
    parent_id: c.parentId,
    body: pick(COMMENT_BODIES),
    like_count: commentLikeCount.get(c.id) ?? 0,
    created_at: c.created,
  }))

  // --- events ---
  const EVENTS = [
    { title: 'Start Up Clinic w/ Mustang', hoursFromNow: 13 },
    { title: 'US Networking Call', hoursFromNow: 48 },
    { title: 'EU Networking Call', hoursFromNow: 120 },
    { title: 'Business Q&A (replay)', hoursFromNow: -72 },
    { title: 'Live Build Session', hoursFromNow: 200 },
  ]
  const eventRows: import('@prisma/client').Prisma.EventCreateManyInput[] = EVENTS.map((e) => {
    const starts = new Date(Date.now() + e.hoursFromNow * 60 * 60 * 1000)
    return { community_id: community.id, creator_id: creator.id, title: e.title, description: 'Join us live. Bring your questions.', location: 'https://meet.google.com/demo', starts_at: starts, ends_at: new Date(starts.getTime() + 60 * 60 * 1000) }
  })

  // --- follows (deduped) ---
  const followSeen = new Set<string>()
  const followRows: import('@prisma/client').Prisma.FollowCreateManyInput[] = []
  for (let i = 0; i < 300; i++) {
    const a = pick(memberIds)
    const b = pick(memberIds)
    if (a === b) continue
    const key = `${a}:${b}`
    if (followSeen.has(key)) continue
    followSeen.add(key)
    followRows.push({ follower_id: a, followee_id: b })
  }

  // ==== bulk insert (FK-safe order) =========================================
  console.log('  inserting...')
  await prisma.profile.createMany({ data: profileRows })
  await prisma.membership.createMany({ data: membershipRows })
  await prisma.post.createMany({ data: postRows })
  for (const c of chunk(commentRows, 500)) await prisma.comment.createMany({ data: c })
  for (const c of chunk(likeRows, 1000)) await prisma.like.createMany({ data: c })
  await prisma.event.createMany({ data: eventRows })
  await prisma.follow.createMany({ data: followRows, skipDuplicates: true })
  // keep the creator's denormalized points honest too
  await prisma.profile.update({ where: { id: creator.id }, data: { points: creatorPoints, level: computeLevel(creatorPoints) } })

  const totalMembers = await prisma.membership.count({ where: { community_id: community.id, status: 'active' } })
  const totalPosts = await prisma.post.count({ where: { community_id: community.id } })
  const totalLikes = await prisma.like.count()
  console.log(`✅ Done: ${totalMembers} members, ${totalPosts} posts, ${totalLikes} likes`)
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e)
    await prisma.$disconnect()
    process.exit(1)
  })
