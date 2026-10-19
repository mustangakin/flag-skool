import 'server-only'

import { prisma } from '@/lib/prisma'
import { computeLevel } from '@/lib/gamification'
import { mentionsCohost } from '@/lib/mentions'
import type { ContentCreatedEvent } from '@/server/services/content-events'
import { LIMITS, PLAN_MONTHLY_ANSWERS, isCohostConfigured, usagePeriod } from '@/server/agent/config'
import { decideTrigger } from '@/server/agent/trigger-rules'
import { enqueue } from '@/server/agent/queue'
import { kickJobs } from '@/server/agent/jobs'

const HOUR_MS = 60 * 60 * 1000

/**
 * Answers already used this month plus asks still in flight. Counting queued
 * and running asks stops a burst from overshooting the cap before any finish.
 */
export async function answersCommitted(communityId: string): Promise<number> {
  const [usage, inFlight] = await Promise.all([
    prisma.agentUsageMonthly.findUnique({
      where: { community_id_period: { community_id: communityId, period: usagePeriod() } },
      select: { answers: true },
    }),
    prisma.agentRun.count({ where: { community_id: communityId, status: { in: ['queued', 'running'] } } }),
  ])
  return (usage?.answers ?? 0) + inFlight
}

/** The monthly answer cap for a community: its override, else its plan's default. */
export function monthlyCapFor(plan: string, override: number | null | undefined): number {
  return override ?? PLAN_MONTHLY_ANSWERS[plan] ?? PLAN_MONTHLY_ANSWERS.basic
}

/**
 * Listener for new posts and comments. When the text tags @cohost and the
 * community has Co-Host on, record a run and queue it. Capped asks are recorded
 * too, so the bubble can say why there's no answer.
 */
export async function handleCohostMention(event: ContentCreatedEvent): Promise<void> {
  if (!mentionsCohost(event.text)) return
  const { principal } = event
  const community = principal.community

  const agent = await prisma.communityAgent.findUnique({ where: { community_id: community.id } })
  if (!agent?.enabled || !isCohostConfigured()) return

  const [profile, asksLastHour, committed] = await Promise.all([
    prisma.profile.findUnique({ where: { id: principal.userId }, select: { points: true } }),
    prisma.agentRun.count({
      where: { principal_id: principal.userId, community_id: community.id, created_at: { gte: new Date(Date.now() - HOUR_MS) } },
    }),
    answersCommitted(community.id),
  ])

  const decision = decideTrigger({
    mentioned: true,
    configured: true,
    agentEnabled: true,
    isStaff: principal.canModerate,
    askerLevel: computeLevel(profile?.points ?? 0),
    minLevelToAsk: agent.min_level_to_ask,
    asksLastHour,
    asksPerHour: LIMITS.asksPerHour,
    answersThisMonth: committed,
    monthlyCap: monthlyCapFor(community.plan, agent.monthly_answer_cap),
    requestedVisibility: event.options.cohostVisibility,
    defaultVisibility: agent.default_visibility,
    allowPublicAnswers: agent.allow_public_answers,
  })
  if (decision.action === 'ignore') return

  const run = await prisma.agentRun.create({
    data: {
      community_id: community.id,
      principal_id: principal.userId,
      principal_role: principal.role,
      agent: 'answerer',
      surface: event.kind,
      anchor_post_id: event.postId,
      anchor_comment_id: event.kind === 'comment' ? event.commentId : null,
      input_text: event.text.slice(0, 4000),
      visibility: decision.visibility,
      status: decision.action === 'run' ? 'queued' : 'capped',
      error_code: decision.action === 'record' ? decision.reason : null,
    },
    select: { id: true },
  })
  if (decision.action !== 'run') return

  await enqueue('agent_run', { runId: run.id }, { dedupeKey: `agent_run:${run.id}`, communityId: community.id })
  kickJobs()
}
