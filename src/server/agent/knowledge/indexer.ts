import 'server-only'

import { createHash } from 'node:crypto'
import { prisma } from '@/lib/prisma'
import { chunkText, estimateTokens, htmlToText } from '@/server/agent/knowledge/chunk'

export type SourceKind = 'lesson' | 'post' | 'event' | 'about'

type SourceDoc = {
  communityId: string
  kind: SourceKind
  refId: string
  courseId: string | null
  lessonId: string | null
  title: string
  /** Heading trail shown with each chunk, e.g. ["Course", "Folder", "Page"]. */
  headings: string[]
  text: string
}

function hashOf(doc: SourceDoc): string {
  return createHash('sha256').update(JSON.stringify([doc.title, doc.headings, doc.text])).digest('hex')
}

/** Upsert a source and replace its chunks. No-op when the content hash is unchanged. */
async function writeSource(doc: SourceDoc): Promise<'indexed' | 'unchanged'> {
  const content_hash = hashOf(doc)
  const existing = await prisma.knowledgeSource.findUnique({
    where: { community_id_kind_ref_id: { community_id: doc.communityId, kind: doc.kind, ref_id: doc.refId } },
    select: { id: true, content_hash: true },
  })
  if (existing?.content_hash === content_hash) return 'unchanged'

  // The heading trail goes into every chunk so a match on "Payouts" finds the
  // page about payouts even when the body never repeats the word.
  const header = doc.headings.join(' › ')
  const pieces = chunkText(doc.text).map((p) => (header ? `${header}\n${p}` : p))

  await prisma.$transaction(async (tx) => {
    const source = await tx.knowledgeSource.upsert({
      where: { community_id_kind_ref_id: { community_id: doc.communityId, kind: doc.kind, ref_id: doc.refId } },
      create: {
        community_id: doc.communityId,
        kind: doc.kind,
        ref_id: doc.refId,
        course_id: doc.courseId,
        title: doc.title,
        content_hash,
      },
      update: { course_id: doc.courseId, title: doc.title, content_hash, indexed_at: new Date() },
      select: { id: true },
    })
    await tx.knowledgeChunk.deleteMany({ where: { source_id: source.id } })
    if (pieces.length > 0) {
      await tx.knowledgeChunk.createMany({
        data: pieces.map((content, i) => ({
          source_id: source.id,
          community_id: doc.communityId,
          course_id: doc.courseId,
          lesson_id: doc.lessonId,
          chunk_index: i,
          content,
          tokens: estimateTokens(content),
          locator: { headings: doc.headings },
        })),
      })
    }
  })
  return 'indexed'
}

/** Remove a deleted item from the index, whichever community it was in. */
async function removeByRef(kind: SourceKind, refId: string): Promise<void> {
  await prisma.knowledgeSource.deleteMany({ where: { kind, ref_id: refId } })
}

/** Remove a source and its chunks (deleted, unpublished or no longer indexable). */
export async function removeSource(communityId: string, kind: SourceKind, refId: string): Promise<void> {
  await prisma.knowledgeSource.deleteMany({ where: { community_id: communityId, kind, ref_id: refId } })
}

/** Index a published lesson in a published course. Anything else is removed from the index. */
export async function indexLesson(lessonId: string): Promise<void> {
  const lesson = await prisma.lesson.findUnique({
    where: { id: lessonId },
    select: {
      id: true,
      title: true,
      description: true,
      content_html: true,
      transcript: true,
      published: true,
      module: { select: { title: true, course: { select: { id: true, title: true, status: true, community_id: true } } } },
    },
  })
  const course = lesson?.module.course
  if (!lesson) return removeByRef('lesson', lessonId)
  if (!course?.community_id) return
  if (!lesson.published || course.status !== 'published') {
    await removeSource(course.community_id, 'lesson', lesson.id)
    return
  }
  const text = [
    lesson.description ?? '',
    htmlToText(lesson.content_html),
    lesson.transcript ? `Transcript:\n${lesson.transcript}` : '',
  ]
    .filter(Boolean)
    .join('\n\n')
  await writeSource({
    communityId: course.community_id,
    kind: 'lesson',
    refId: lesson.id,
    courseId: course.id,
    lessonId: lesson.id,
    title: lesson.title,
    headings: [course.title, lesson.module.title, lesson.title],
    text,
  })
}

/** Index every lesson in a course (after a publish/unpublish of the whole course). */
export async function indexCourse(courseId: string): Promise<void> {
  const exists = await prisma.course.findUnique({ where: { id: courseId }, select: { id: true } })
  if (!exists) {
    await prisma.knowledgeSource.deleteMany({ where: { course_id: courseId } })
    return
  }
  const lessons = await prisma.lesson.findMany({
    where: { module: { course_id: courseId } },
    select: { id: true },
  })
  for (const l of lessons) await indexLesson(l.id)
}

/** Index a feed post with the comments written by its community's staff (authoritative answers). */
export async function indexPost(postId: string): Promise<void> {
  const post = await prisma.post.findUnique({
    where: { id: postId },
    select: {
      id: true,
      title: true,
      body: true,
      community_id: true,
      community: { select: { owner_id: true, admins: { select: { user_id: true } } } },
      category: { select: { name: true } },
    },
  })
  if (!post) return removeByRef('post', postId)
  const staff = [post.community.owner_id, ...post.community.admins.map((a) => a.user_id)]
  const staffComments = await prisma.comment.findMany({
    where: { post_id: post.id, author_id: { in: staff } },
    orderBy: { created_at: 'asc' },
    take: 20,
    select: { body: true, author: { select: { full_name: true } } },
  })
  const title = post.title ?? post.body.slice(0, 80)
  const text = [
    post.body,
    ...staffComments.map((c) => `Reply from ${c.author.full_name ?? 'the team'}: ${c.body}`),
  ].join('\n\n')
  await writeSource({
    communityId: post.community_id,
    kind: 'post',
    refId: post.id,
    courseId: null,
    lessonId: null,
    title,
    headings: ['Community', post.category?.name ?? 'Post', title],
    text,
  })
}

/** Index a calendar event. */
export async function indexEvent(eventId: string): Promise<void> {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: { id: true, community_id: true, title: true, description: true, location: true, starts_at: true, ends_at: true },
  })
  if (!event) return removeByRef('event', eventId)
  const when = `Starts ${event.starts_at.toISOString()}${event.ends_at ? `, ends ${event.ends_at.toISOString()}` : ''}`
  const text = [when, event.location ? `Where: ${event.location}` : '', event.description ?? '']
    .filter(Boolean)
    .join('\n')
  await writeSource({
    communityId: event.community_id,
    kind: 'event',
    refId: event.id,
    courseId: null,
    lessonId: null,
    title: event.title,
    headings: ['Calendar', event.title],
    text,
  })
}

/** Index the community's description and rules. */
export async function indexAbout(communityId: string): Promise<void> {
  const c = await prisma.community.findUnique({
    where: { id: communityId },
    select: { id: true, name: true, description: true, rules: true },
  })
  if (!c) return
  const text = [c.description ?? '', c.rules ? `Community rules:\n${c.rules}` : ''].filter(Boolean).join('\n\n')
  await writeSource({
    communityId: c.id,
    kind: 'about',
    refId: c.id,
    courseId: null,
    lessonId: null,
    title: `About ${c.name}`,
    headings: [c.name, 'About'],
    text,
  })
}

/** Index everything in a community. Used by the backfill script. */
export async function indexCommunity(communityId: string): Promise<{ lessons: number; posts: number; events: number }> {
  const [lessons, posts, events] = await Promise.all([
    prisma.lesson.findMany({ where: { module: { course: { community_id: communityId } } }, select: { id: true } }),
    prisma.post.findMany({ where: { community_id: communityId }, select: { id: true } }),
    prisma.event.findMany({ where: { community_id: communityId }, select: { id: true } }),
  ])
  for (const l of lessons) await indexLesson(l.id)
  for (const p of posts) await indexPost(p.id)
  for (const e of events) await indexEvent(e.id)
  await indexAbout(communityId)
  return { lessons: lessons.length, posts: posts.length, events: events.length }
}
