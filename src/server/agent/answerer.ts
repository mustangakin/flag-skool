import 'server-only'

import { prisma } from '@/lib/prisma'
import { computeLevel } from '@/lib/gamification'
import { resolveMemberPrincipal } from '@/server/principal'
import { LIMITS, costMicroUsd, modelFor, usagePeriod, type Usage } from '@/server/agent/config'
import { anthropicModel, isRetryableModelError, type ModelPort } from '@/server/agent/model'
import { checkCitations, type SeenChunk } from '@/server/agent/citations'
import { allowedTools } from '@/server/agent/policy'
import { loadCourseScope } from '@/server/agent/knowledge/load-scope'
import { ANSWERER_TOOLS } from '@/server/agent/tools'
import { ANSWERER_RULES, communityBlock, safeLabel, untrusted } from '@/server/agent/prompts'
import { runToolLoop, type LoopResult } from '@/server/agent/loop'

export type Citation = { kind: string; id: string; title: string; href: string }

const NOT_FOUND_FALLBACK = "I couldn't find this in the community's content yet. I've flagged it for the team."
const REFUSED_TEXT = "I can't help with that one here. The community team can take it from here."

type RunMeta = { attempt: number; maxAttempts: number }

/** A run 'running' for longer than this is treated as abandoned by a dead worker. */
const RUN_STALL_MS = 6 * 60 * 1000

/**
 * Execute one Answerer run end to end: load the run and its anchor, resolve
 * the asker's access, run the tool loop, validate citations, store the bubble,
 * and notify. Retryable model errors are rethrown for the job queue until the
 * last attempt; everything else marks the run failed.
 */
export async function executeAnswererRun(runId: string, meta: RunMeta, model: ModelPort = anthropicModel): Promise<void> {
  const run = await prisma.agentRun.findUnique({
    where: { id: runId },
    include: { community: { include: { agent: true } } },
  })
  if (!run) return

  // Claim the run atomically so two workers (a kick and the sweeper, or an
  // expired lease) can never answer it twice. A 'running' run is only taken
  // over once it has clearly stalled.
  const stalledBefore = new Date(Date.now() - RUN_STALL_MS)
  const claimed = await prisma.agentRun.updateMany({
    where: {
      id: runId,
      OR: [{ status: 'queued' }, { status: 'running', started_at: { lt: stalledBefore } }],
    },
    data: { status: 'running', started_at: new Date() },
  })
  if (claimed.count === 0) return
  const started = Date.now()

  try {
    const principal = await resolveMemberPrincipal(run.principal_id, run.community, 'agent')
    if (!principal.ok) return finish(runId, 'canceled', { error: 'asker_not_member' })

    const context = await loadThreadContext(run)
    if (!context) return finish(runId, 'canceled', { error: 'anchor_missing' })

    const visibility = run.visibility === 'public' ? 'public' : 'private'
    const scope = await loadCourseScope(principal.value, visibility)
    const seen = new Map<string, SeenChunk>()
    const modelId = modelFor('answer')

    const result = await runToolLoop({
      model,
      modelId,
      system: [
        ANSWERER_RULES,
        communityBlock({
          communityName: run.community.name,
          displayName: run.community.agent?.display_name ?? 'Co-Host',
          teachingRules: run.community.agent?.teaching_rules ?? null,
        }),
      ],
      tools: allowedTools(ANSWERER_TOOLS, { role: principal.value.role, surface: run.surface as 'post' }),
      ctx: { communityId: run.community_id, scope, seen },
      userMessage: buildUserMessage({
        askerName: context.askerName,
        askerLevel: context.askerLevel,
        visibility,
        thread: context.thread,
        question: run.input_text,
      }),
    })

    await storeOutcome({
      run: { id: run.id, community_id: run.community_id, principal_id: run.principal_id, visibility, anchor_post_id: run.anchor_post_id, anchor_comment_id: run.anchor_comment_id, anchor_lesson_id: run.anchor_lesson_id },
      communitySlug: run.community.slug,
      allowedCourseIds: new Set(scope.allowedCourseIds),
      seen,
      result,
      latencyMs: Date.now() - started,
    })
  } catch (err) {
    if (isRetryableModelError(err) && meta.attempt < meta.maxAttempts) {
      await prisma.agentRun.update({ where: { id: runId }, data: { status: 'queued' } })
      throw err
    }
    console.error('[cohost] run failed', { runId, err })
    await finish(runId, 'failed', { error: err instanceof Error ? err.message : 'unknown', latencyMs: Date.now() - started })
  }
}

async function finish(
  runId: string,
  status: 'failed' | 'canceled',
  a: { error: string; latencyMs?: number },
): Promise<void> {
  // Never overwrite a run another attempt already finished.
  await prisma.agentRun.updateMany({
    where: { id: runId, status: { in: ['queued', 'running'] } },
    data: { status, error_code: a.error.slice(0, 120), finished_at: new Date(), latency_ms: a.latencyMs ?? null },
  })
}

type ThreadContext = { askerName: string; askerLevel: number; thread: string[] }

/** The post (and the comments around the tag) as untrusted context. Null when the anchor is gone. */
async function loadThreadContext(run: {
  principal_id: string
  anchor_post_id: string | null
  anchor_comment_id: string | null
}): Promise<ThreadContext | null> {
  if (!run.anchor_post_id) return null
  const [asker, post] = await Promise.all([
    prisma.profile.findUnique({ where: { id: run.principal_id }, select: { full_name: true, points: true } }),
    prisma.post.findUnique({
      where: { id: run.anchor_post_id },
      select: {
        title: true,
        body: true,
        author: { select: { full_name: true } },
        comments: {
          orderBy: { created_at: 'desc' },
          take: LIMITS.threadComments,
          select: { id: true, body: true, author: { select: { full_name: true } } },
        },
      },
    }),
  ])
  if (!post) return null
  if (run.anchor_comment_id && !post.comments.some((c) => c.id === run.anchor_comment_id)) {
    const exists = await prisma.comment.findUnique({ where: { id: run.anchor_comment_id }, select: { id: true } })
    if (!exists) return null
  }
  const max = LIMITS.untrustedItemChars
  const thread = [
    untrusted(`post by ${post.author.full_name ?? 'a member'}`, [post.title, post.body].filter(Boolean).join('\n'), max),
    ...post.comments
      .slice()
      .reverse()
      .map((c) => untrusted(`comment by ${c.author.full_name ?? 'a member'}`, c.body, max)),
  ]
  return { askerName: asker?.full_name ?? 'A member', askerLevel: computeLevel(asker?.points ?? 0), thread }
}

export function buildUserMessage(a: {
  askerName: string
  askerLevel: number
  visibility: 'private' | 'public'
  thread: string[]
  question: string
}): string {
  const audience =
    a.visibility === 'public'
      ? 'Your answer will be visible to every member, so it may only use content every member can open.'
      : 'Only the asker will see your answer, so you may use everything they can open.'
  return [
    `Asked by ${safeLabel(a.askerName)} (level ${a.askerLevel}). ${audience}`,
    'The thread it was asked in:',
    ...a.thread,
    'The message that tagged you:',
    untrusted('the question', a.question, LIMITS.untrustedItemChars),
  ].join('\n\n')
}

async function storeOutcome(a: {
  run: {
    id: string
    community_id: string
    principal_id: string
    visibility: 'private' | 'public'
    anchor_post_id: string | null
    anchor_comment_id: string | null
    anchor_lesson_id: string | null
  }
  communitySlug: string
  allowedCourseIds: Set<string>
  seen: Map<string, SeenChunk>
  result: LoopResult
  latencyMs: number
}): Promise<void> {
  const { run, result } = a
  const cost = costMicroUsd(result.model, result.usage)
  const runUpdate = runAccounting(result, cost, a.latencyMs)

  if (result.kind === 'no_answer') {
    await prisma.agentRun.update({ where: { id: run.id }, data: { ...runUpdate, status: 'failed', error_code: 'no_answer' } })
    await bumpUsage(run.community_id, cost, false)
    return
  }

  let outcome: 'answer' | 'not_found' | 'refused'
  let body: string
  let citations: Citation[] = []
  if (result.kind === 'refused') {
    outcome = 'refused'
    body = REFUSED_TEXT
  } else {
    const check = checkCitations(result.answer.cited_ids, a.seen, a.allowedCourseIds)
    if (!check.ok) {
      // A citation the model never saw, or outside the scope: don't publish an
      // answer we can't stand behind. Treat as not found and flag for the team.
      outcome = 'not_found'
      body = NOT_FOUND_FALLBACK
    } else {
      outcome = result.answer.outcome
      body = result.answer.outcome === 'not_found' ? NOT_FOUND_FALLBACK : result.answer.answer.slice(0, LIMITS.answerChars)
      citations = result.answer.outcome === 'answer' ? await toCitations(check.citations, a.communitySlug) : []
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.agentReply.create({
      data: {
        run_id: run.id,
        community_id: run.community_id,
        asker_id: run.principal_id,
        anchor_post_id: run.anchor_post_id,
        anchor_comment_id: run.anchor_comment_id,
        anchor_lesson_id: run.anchor_lesson_id,
        visibility: run.visibility,
        outcome,
        body_md: body,
        citations,
        source_course_ids: [...new Set([...a.seen.values()].flatMap((c) => (c.courseId ? [c.courseId] : [])))],
      },
    })
    await tx.agentRun.update({
      where: { id: run.id },
      data: { ...runUpdate, status: outcome === 'refused' ? 'refused' : 'succeeded' },
    })
    await tx.notification.create({
      data: {
        user_id: run.principal_id,
        actor_id: null,
        actor_kind: 'agent',
        kind: 'agent_answer',
        community_id: run.community_id,
        post_id: run.anchor_post_id,
        comment_id: run.anchor_comment_id,
      },
    })
    if (outcome === 'not_found') {
      const staff = await staffToNotify(tx, run.community_id)
      if (staff.length > 0) {
        await tx.notification.createMany({
          data: staff.map((userId) => ({
            user_id: userId,
            actor_id: null,
            actor_kind: 'agent',
            kind: 'agent_escalation',
            community_id: run.community_id,
            post_id: run.anchor_post_id,
            comment_id: run.anchor_comment_id,
          })),
        })
      }
    }
  })
  await bumpUsage(run.community_id, cost, true)
}

function runAccounting(result: LoopResult, cost: number, latencyMs: number) {
  const u: Usage = result.usage
  return {
    model: result.model,
    input_tokens: u.inputTokens,
    output_tokens: u.outputTokens,
    cache_read_tokens: u.cacheReadTokens,
    cache_write_tokens: u.cacheWriteTokens,
    cost_micro_usd: cost,
    latency_ms: latencyMs,
    tool_trace: result.trace as unknown as object[],
    finished_at: new Date(),
  }
}

async function staffToNotify(
  tx: Pick<typeof prisma, 'community' | 'communityAdmin'>,
  communityId: string,
): Promise<string[]> {
  const [community, admins] = await Promise.all([
    tx.community.findUnique({ where: { id: communityId }, select: { owner_id: true } }),
    tx.communityAdmin.findMany({
      where: { community_id: communityId, role: { in: ['owner', 'admin', 'moderator'] } },
      select: { user_id: true },
    }),
  ])
  return [...new Set([community?.owner_id, ...admins.map((a) => a.user_id)].filter((id): id is string => Boolean(id)))]
}

async function bumpUsage(communityId: string, cost: number, answered: boolean): Promise<void> {
  const period = usagePeriod()
  await prisma.agentUsageMonthly.upsert({
    where: { community_id_period: { community_id: communityId, period } },
    create: { community_id: communityId, period, runs: 1, answers: answered ? 1 : 0, cost_micro_usd: cost },
    update: {
      runs: { increment: 1 },
      answers: { increment: answered ? 1 : 0 },
      cost_micro_usd: { increment: cost },
    },
  })
}

/** Turn validated chunks into links members can open. */
async function toCitations(chunks: SeenChunk[], slug: string): Promise<Citation[]> {
  const lessonIds = chunks.filter((c) => c.kind === 'lesson').map((c) => c.refId)
  const lessons = lessonIds.length
    ? await prisma.lesson.findMany({
        where: { id: { in: lessonIds } },
        select: { id: true, module: { select: { course: { select: { slug: true } } } } },
      })
    : []
  const courseSlug = new Map(lessons.map((l) => [l.id, l.module.course.slug]))
  return chunks.flatMap((c): Citation[] => {
    switch (c.kind) {
      case 'lesson': {
        const cs = courseSlug.get(c.refId)
        return cs ? [{ kind: 'lesson', id: c.refId, title: c.title, href: `/${slug}/classroom/${cs}/${c.refId}` }] : []
      }
      case 'post':
        return [{ kind: 'post', id: c.refId, title: c.title, href: `/${slug}/community/post/${c.refId}` }]
      case 'event':
        return [{ kind: 'event', id: c.refId, title: c.title, href: `/${slug}/calendar?event=${c.refId}` }]
      case 'about':
        return [{ kind: 'about', id: c.refId, title: c.title, href: `/${slug}/about` }]
      default:
        return []
    }
  })
}
