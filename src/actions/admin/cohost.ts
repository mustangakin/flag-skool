'use server'

import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { requireCommunityAdmin } from '@/lib/guards'
import { cohostSettingsSchema, type CohostSettingsInput } from '@/lib/validations/cohost'
import { isCohostConfigured, usagePeriod } from '@/server/agent/config'
import { monthlyCapFor } from '@/server/agent/trigger'
import { requestIndex } from '@/server/agent/jobs'

export type CohostAdminSettings = CohostSettingsInput & {
  /** False when the platform has no API key or the kill switch is on. */
  platformReady: boolean
  answersThisMonth: number
  monthlyCap: number
  costThisMonthUsd: number
  indexedSources: number
}

type Result<T = undefined> = { success: true; value: T } | { success: false; error: string }

const DEFAULTS: CohostSettingsInput = {
  enabled: false,
  displayName: 'Co-Host',
  teachingRules: null,
  defaultVisibility: 'private',
  allowPublicAnswers: true,
  minLevelToAsk: 1,
}

/** Co-Host settings plus this month's usage, for the Plugins tab. Admins only. */
export async function getCohostAdminSettings(): Promise<Result<CohostAdminSettings>> {
  const ctx = await requireCommunityAdmin()
  if (!ctx.ok) return { success: false, error: ctx.error }
  const community = ctx.value.community
  const [agent, usage, indexedSources] = await Promise.all([
    prisma.communityAgent.findUnique({ where: { community_id: community.id } }),
    prisma.agentUsageMonthly.findUnique({
      where: { community_id_period: { community_id: community.id, period: usagePeriod() } },
    }),
    prisma.knowledgeSource.count({ where: { community_id: community.id } }),
  ])
  const settings: CohostSettingsInput = agent
    ? {
        enabled: agent.enabled,
        displayName: agent.display_name,
        teachingRules: agent.teaching_rules,
        defaultVisibility: agent.default_visibility === 'public' ? 'public' : 'private',
        allowPublicAnswers: agent.allow_public_answers,
        minLevelToAsk: agent.min_level_to_ask,
      }
    : DEFAULTS
  return {
    success: true,
    value: {
      ...settings,
      platformReady: isCohostConfigured(),
      answersThisMonth: usage?.answers ?? 0,
      monthlyCap: monthlyCapFor(community.plan, agent?.monthly_answer_cap),
      costThisMonthUsd: (usage?.cost_micro_usd ?? 0) / 1_000_000,
      indexedSources,
    },
  }
}

/** Save Co-Host settings. Turning it on (re)indexes the community's content. Admins only. */
export async function updateCohostSettings(input: CohostSettingsInput): Promise<Result> {
  const parsed = cohostSettingsSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid settings.' }
  const ctx = await requireCommunityAdmin()
  if (!ctx.ok) return { success: false, error: ctx.error }
  const community = ctx.value.community
  const d = parsed.data

  const before = await prisma.communityAgent.findUnique({
    where: { community_id: community.id },
    select: { enabled: true },
  })
  const data = {
    enabled: d.enabled,
    display_name: d.displayName,
    teaching_rules: d.teachingRules || null,
    default_visibility: d.allowPublicAnswers ? d.defaultVisibility : 'private',
    allow_public_answers: d.allowPublicAnswers,
    min_level_to_ask: d.minLevelToAsk,
  }
  await prisma.communityAgent.upsert({
    where: { community_id: community.id },
    create: { community_id: community.id, ...data },
    update: data,
  })

  if (d.enabled && !before?.enabled) {
    await requestIndex({ kind: 'community', refId: community.id, communityId: community.id })
  }
  revalidatePath('/[communitySlug]/community', 'page')
  revalidatePath('/[communitySlug]/community/post/[postId]', 'page')
  return { success: true, value: undefined }
}
