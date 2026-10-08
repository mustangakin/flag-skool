import 'server-only'

import { prisma } from '@/lib/prisma'
import { usagePeriod } from '@/server/agent/config'

export type ActivityRow = {
  id: string
  question: string
  askerName: string
  status: string
  outcome: string | null
  visibility: string
  href: string | null
  costUsd: number
  latencyMs: number | null
  tools: string[]
  createdAt: string
}

export type DeskSummary = {
  runsThisMonth: number
  answersThisMonth: number
  costThisMonthUsd: number
  notFoundThisMonth: number
}

/** Recent Co-Host runs for the staff Desk, newest first. Includes private asks: staff review them here, never inline. */
export async function getDeskActivity(communityId: string, communitySlug: string, limit = 50): Promise<ActivityRow[]> {
  const runs = await prisma.agentRun.findMany({
    where: { community_id: communityId },
    orderBy: { created_at: 'desc' },
    take: limit,
    select: {
      id: true,
      input_text: true,
      status: true,
      visibility: true,
      anchor_post_id: true,
      cost_micro_usd: true,
      latency_ms: true,
      tool_trace: true,
      created_at: true,
      principal: { select: { full_name: true } },
      reply: { select: { outcome: true } },
    },
  })
  return runs.map((r) => ({
    id: r.id,
    question: r.input_text,
    askerName: r.principal.full_name ?? 'A member',
    status: r.status,
    outcome: r.reply?.outcome ?? null,
    visibility: r.visibility,
    href: r.anchor_post_id ? `/${communitySlug}/community/post/${r.anchor_post_id}` : null,
    costUsd: r.cost_micro_usd / 1_000_000,
    latencyMs: r.latency_ms,
    tools: Array.isArray(r.tool_trace)
      ? r.tool_trace.flatMap((t) => (t && typeof t === 'object' && 'tool' in t ? [String((t as { tool: unknown }).tool)] : []))
      : [],
    createdAt: r.created_at.toISOString(),
  }))
}

export async function getDeskSummary(communityId: string): Promise<DeskSummary> {
  const monthStart = new Date(`${usagePeriod()}-01T00:00:00Z`)
  const [usage, notFound] = await Promise.all([
    prisma.agentUsageMonthly.findUnique({
      where: { community_id_period: { community_id: communityId, period: usagePeriod() } },
    }),
    prisma.agentReply.count({
      where: { community_id: communityId, outcome: 'not_found', created_at: { gte: monthStart } },
    }),
  ])
  return {
    runsThisMonth: usage?.runs ?? 0,
    answersThisMonth: usage?.answers ?? 0,
    costThisMonthUsd: (usage?.cost_micro_usd ?? 0) / 1_000_000,
    notFoundThisMonth: notFound,
  }
}
