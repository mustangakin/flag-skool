import 'server-only'

import { after } from 'next/server'
import type { Prisma } from '@prisma/client'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { drainJobs, enqueue, type JobHandler, type JobKind } from '@/server/agent/queue'
import { executeAnswererRun } from '@/server/agent/answerer'
import { indexAbout, indexCommunity, indexCourse, indexEvent, indexLesson, indexPost, removeSource } from '@/server/agent/knowledge/indexer'

const agentRunPayload = z.object({ runId: z.string().uuid() })
const indexPayload = z.object({
  kind: z.enum(['lesson', 'course', 'post', 'event', 'about', 'community', 'remove']),
  refId: z.string().uuid(),
  communityId: z.string().uuid().optional(),
  sourceKind: z.enum(['lesson', 'post', 'event', 'about']).optional(),
})
export type IndexRequest = z.infer<typeof indexPayload>

async function runIndexJob(payload: Prisma.JsonValue): Promise<void> {
  const p = indexPayload.parse(payload)
  switch (p.kind) {
    case 'lesson':
      return indexLesson(p.refId)
    case 'course':
      return indexCourse(p.refId)
    case 'post':
      return indexPost(p.refId)
    case 'event':
      return indexEvent(p.refId)
    case 'about':
      return indexAbout(p.refId)
    case 'community':
      await indexCommunity(p.refId)
      return
    case 'remove':
      if (p.communityId && p.sourceKind) await removeSource(p.communityId, p.sourceKind, p.refId)
      return
  }
}

const HANDLERS: Record<JobKind, JobHandler> = {
  agent_run: {
    run: async (payload, meta) => {
      const { runId } = agentRunPayload.parse(payload)
      await executeAnswererRun(runId, meta)
    },
    // The queue gave up: show the asker a failed bubble (with Retry) instead of "answering…" forever.
    onDead: async (payload) => {
      const parsed = agentRunPayload.safeParse(payload)
      if (!parsed.success) return
      await prisma.agentRun.updateMany({
        where: { id: parsed.data.runId, status: { in: ['queued', 'running'] } },
        data: { status: 'failed', error_code: 'job_dead', finished_at: new Date() },
      })
    },
  },
  index_source: { run: runIndexJob },
}

/** Run due jobs now. Used by the immediate kick and the cron sweeper. */
export function runDueJobs(opts: { deadlineMs?: number } = {}) {
  return drainJobs(HANDLERS, { deadlineMs: opts.deadlineMs ?? 60_000 })
}

/**
 * Process the queue right after the current response is sent, so a Co-Host
 * answer starts within the same function invocation. The cron sweeper is the
 * safety net when this is cut short.
 */
export function kickJobs(): void {
  try {
    after(async () => {
      try {
        await runDueJobs({ deadlineMs: 240_000 })
      } catch (err) {
        console.error('[jobs] kick failed', err)
      }
    })
  } catch {
    // Outside a request (scripts, tests): the sweeper picks the job up.
  }
}

/**
 * Re-index something after it changed. Deduped per item, so ten quick edits to
 * one lesson index it once. Never throws: indexing must not break a save.
 */
export async function requestIndex(req: IndexRequest): Promise<void> {
  try {
    await enqueue('index_source', req, { dedupeKey: `index:${req.kind}:${req.refId}`, communityId: req.communityId })
    kickJobs()
  } catch (err) {
    console.error('[jobs] could not queue indexing', { req, err })
  }
}
