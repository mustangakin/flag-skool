'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { principalFromSession } from '@/lib/guards'
import { canSeeBubble, canShareCitations, parseCitations, toBubbleView, type BubbleView, type RunRow } from '@/lib/agent-bubbles'
import { renderAgentMarkdown } from '@/lib/agent-markdown'
import { isCohostConfigured } from '@/server/agent/config'
import { resolveScope } from '@/server/agent/knowledge/scope'
import { enqueue } from '@/server/agent/queue'
import { kickJobs } from '@/server/agent/jobs'
import { answersCommitted, monthlyCapFor } from '@/server/agent/trigger'

type Result = { success: true } | { success: false; error: string }

/** A failed answer can be retried once by the asker. */
const MAX_RETRIES = 1

/** Add the server-rendered answer HTML (model output never reaches the client unsanitised). */
function withHtml(view: BubbleView): BubbleView {
  return { ...view, bodyHtml: view.bodyMd ? renderAgentMarkdown(view.bodyMd) : null }
}

const runSelect = {
  id: true,
  principal_id: true,
  status: true,
  error_code: true,
  visibility: true,
  anchor_post_id: true,
  anchor_comment_id: true,
  created_at: true,
  reply: {
    select: {
      id: true,
      outcome: true,
      body_md: true,
      citations: true,
      state: true,
      visibility: true,
      edited_by: true,
      helpful_count: true,
      feedback: { select: { user_id: true, rating: true } },
    },
  },
} as const

export type CohostClientConfig = {
  enabled: boolean
  displayName: string
  defaultVisibility: 'private' | 'public'
  allowPublic: boolean
}

const COHOST_OFF: CohostClientConfig = { enabled: false, displayName: 'Co-Host', defaultVisibility: 'private', allowPublic: false }

/** What the composer needs: can Co-Host be tagged here, its name, and the visibility options. */
export async function getCohostConfig(communityId?: string): Promise<CohostClientConfig> {
  const principal = await principalFromSession(communityId)
  if (!principal.ok || !isCohostConfigured()) return COHOST_OFF
  const agent = await prisma.communityAgent.findUnique({ where: { community_id: principal.value.community.id } })
  if (!agent?.enabled) return COHOST_OFF
  return {
    enabled: true,
    displayName: agent.display_name,
    defaultVisibility: agent.default_visibility === 'public' && agent.allow_public_answers ? 'public' : 'private',
    allowPublic: agent.allow_public_answers,
  }
}

/** Every Co-Host bubble on a post (the post itself and its comments) this viewer may see. */
export async function getPostBubbles(postId: string, communityId?: string): Promise<BubbleView[]> {
  const principal = await principalFromSession(communityId)
  if (!principal.ok || !principal.value.isMember) return []
  const viewer = { id: principal.value.userId, canModerate: principal.value.canModerate }
  const runs = await prisma.agentRun.findMany({
    where: { anchor_post_id: postId, community_id: principal.value.community.id, agent: 'answerer' },
    orderBy: { created_at: 'asc' },
    take: 200,
    select: runSelect,
  })
  return (runs as RunRow[]).filter((r) => canSeeBubble(r, viewer)).map((r) => withHtml(toBubbleView(r, viewer.id)))
}

/** One bubble, for polling while Co-Host answers. Null when the viewer can't see it. */
export async function getBubble(runId: string): Promise<BubbleView | null> {
  if (!z.string().uuid().safeParse(runId).success) return null
  const principal = await principalFromSession()
  if (!principal.ok || !principal.value.isMember) return null
  const run = await prisma.agentRun.findFirst({
    where: { id: runId, community_id: principal.value.community.id },
    select: runSelect,
  })
  const viewer = { id: principal.value.userId, canModerate: principal.value.canModerate }
  if (!run || !canSeeBubble(run as RunRow, viewer)) return null
  return withHtml(toBubbleView(run as RunRow, viewer.id))
}

async function loadReply(replyId: string) {
  if (!z.string().uuid().safeParse(replyId).success) return null
  const principal = await principalFromSession()
  if (!principal.ok || !principal.value.isMember) return null
  const reply = await prisma.agentReply.findFirst({
    where: { id: replyId, community_id: principal.value.community.id },
    select: { id: true, asker_id: true, visibility: true, state: true, outcome: true, citations: true, run_id: true, source_course_ids: true },
  })
  return reply ? { reply, principal: principal.value } : null
}

function refresh() {
  revalidatePath('/[communitySlug]/community/post/[postId]', 'page')
  revalidatePath('/[communitySlug]/community', 'page')
}

/** The asker makes their private answer visible to members. */
export async function shareAgentReply(replyId: string): Promise<Result> {
  const found = await loadReply(replyId)
  if (!found) return { success: false, error: 'Answer not found.' }
  const { reply, principal } = found
  if (reply.asker_id !== principal.userId) return { success: false, error: 'Only the person who asked can share this.' }
  if (reply.visibility === 'public') return { success: true }

  const agent = await prisma.communityAgent.findUnique({
    where: { community_id: principal.community.id },
    select: { allow_public_answers: true },
  })
  if (!agent?.allow_public_answers) return { success: false, error: 'This community keeps Co-Host answers private.' }

  // A private answer may draw on courses the asker unlocked. Sharing it would
  // hand that content to members who haven't, so every course the run READ
  // (not just what it chose to cite) must be open to a brand-new member.
  const citations = parseCitations(reply.citations)
  const read = new Set(reply.source_course_ids)
  const lessonIds = citations.filter((c) => c.kind === 'lesson').map((c) => c.id)
  if (read.size > 0 || lessonIds.length > 0) {
    const [courses, lessons] = await Promise.all([
      prisma.course.findMany({
        where: { community_id: principal.community.id, status: 'published' },
        select: { id: true, title: true, slug: true, access_type: true, unlock_level: true, unlock_after_days: true },
      }),
      prisma.lesson.findMany({ where: { id: { in: lessonIds } }, select: { id: true, module: { select: { course_id: true } } } }),
    ])
    const scope = resolveScope(
      courses.map((c) => ({ id: c.id, title: c.title, slug: c.slug, accessType: c.access_type, unlockLevel: c.unlock_level, unlockAfterDays: c.unlock_after_days })),
      { memberLevel: 1, daysSinceJoined: 0, enrolledCourseIds: new Set(), isAdmin: false },
      'public',
    )
    const open = new Set(scope.allowedCourseIds)
    const openLessons = new Set(lessons.filter((l) => open.has(l.module.course_id)).map((l) => l.id))
    const readOnlyOpen = [...read].every((id) => open.has(id))
    if (!readOnlyOpen || !canShareCitations(citations, openLessons)) {
      return { success: false, error: 'This answer draws on lessons not every member can open, so it stays private.' }
    }
  }

  await prisma.$transaction([
    prisma.agentReply.update({ where: { id: reply.id }, data: { visibility: 'public' } }),
    prisma.agentRun.update({ where: { id: reply.run_id }, data: { visibility: 'public' } }),
  ])
  refresh()
  return { success: true }
}

/** Thumbs up (1), thumbs down (-1), or clear (0). Updates the helpful count. */
export async function rateAgentReply(replyId: string, rating: number): Promise<Result> {
  if (![1, -1, 0].includes(rating)) return { success: false, error: 'Invalid rating.' }
  const found = await loadReply(replyId)
  if (!found) return { success: false, error: 'Answer not found.' }
  const { reply, principal } = found
  if (reply.visibility !== 'public' && reply.asker_id !== principal.userId) {
    return { success: false, error: 'Answer not found.' }
  }
  await prisma.$transaction(async (tx) => {
    const key = { reply_id_user_id: { reply_id: reply.id, user_id: principal.userId } }
    if (rating === 0) await tx.agentReplyFeedback.deleteMany({ where: { reply_id: reply.id, user_id: principal.userId } })
    else await tx.agentReplyFeedback.upsert({ where: key, create: { reply_id: reply.id, user_id: principal.userId, rating }, update: { rating } })
    const helpful = await tx.agentReplyFeedback.count({ where: { reply_id: reply.id, rating: 1 } })
    await tx.agentReply.update({ where: { id: reply.id }, data: { helpful_count: helpful } })
  })
  return { success: true }
}

/** Moderators hide, unhide, pin or unpin a public answer. */
export async function moderateAgentReply(replyId: string, action: 'hide' | 'unhide' | 'pin' | 'unpin'): Promise<Result> {
  const found = await loadReply(replyId)
  if (!found) return { success: false, error: 'Answer not found.' }
  if (!found.principal.canModerate) return { success: false, error: 'Moderator access required.' }
  if (found.reply.visibility !== 'public') return { success: false, error: 'Only shared answers can be moderated.' }
  const state = action === 'hide' ? 'hidden' : action === 'pin' ? 'pinned' : 'visible'
  await prisma.agentReply.update({ where: { id: found.reply.id }, data: { state } })
  refresh()
  return { success: true }
}

const editSchema = z.string().trim().min(1, 'Write the answer first.').max(1500)

/** Moderators correct a public answer. It's marked as edited. */
export async function editAgentReply(replyId: string, body: string): Promise<Result> {
  const parsed = editSchema.safeParse(body)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid answer.' }
  const found = await loadReply(replyId)
  if (!found) return { success: false, error: 'Answer not found.' }
  if (!found.principal.canModerate) return { success: false, error: 'Moderator access required.' }
  if (found.reply.visibility !== 'public') return { success: false, error: 'Only shared answers can be edited.' }
  await prisma.agentReply.update({
    where: { id: found.reply.id },
    data: { body_md: parsed.data, edited_by: found.principal.userId },
  })
  refresh()
  return { success: true }
}

/** The asker retries a run that failed. */
export async function retryAgentRun(runId: string): Promise<Result> {
  if (!z.string().uuid().safeParse(runId).success) return { success: false, error: 'Not found.' }
  const principal = await principalFromSession()
  if (!principal.ok) return { success: false, error: principal.error }
  if (!principal.value.isMember) return { success: false, error: 'You must be a member to do that.' }
  const community = principal.value.community
  const run = await prisma.agentRun.findFirst({
    where: { id: runId, community_id: community.id, principal_id: principal.value.userId, status: 'failed' },
    select: { id: true, retries: true },
  })
  if (!run) return { success: false, error: 'Nothing to retry.' }
  if (run.retries >= MAX_RETRIES) return { success: false, error: 'Co-Host already tried again. Ask a new question instead.' }

  const agent = await prisma.communityAgent.findUnique({ where: { community_id: community.id } })
  if (!agent?.enabled || !isCohostConfigured()) return { success: false, error: 'Co-Host is off in this community.' }
  if ((await answersCommitted(community.id)) >= monthlyCapFor(community.plan, agent.monthly_answer_cap)) {
    return { success: false, error: 'Co-Host has reached this month’s answer limit.' }
  }

  // Conditional update: two quick clicks can't both re-queue the run.
  const claimed = await prisma.agentRun.updateMany({
    where: { id: run.id, status: 'failed', retries: run.retries },
    data: { status: 'queued', error_code: null, retries: { increment: 1 } },
  })
  if (claimed.count === 0) return { success: false, error: 'Nothing to retry.' }
  await enqueue('agent_run', { runId: run.id }, { dedupeKey: `agent_run:${run.id}`, communityId: principal.value.community.id })
  kickJobs()
  return { success: true }
}
