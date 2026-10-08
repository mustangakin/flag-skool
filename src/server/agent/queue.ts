import 'server-only'

import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { nextRunAfter } from '@/server/agent/queue-math'

/**
 * A small Postgres job queue. Jobs are claimed with FOR UPDATE SKIP LOCKED and
 * a row lease (`lease_until`), never a session advisory lock, because the app
 * runs on the pgbouncer transaction pooler where session state doesn't stick.
 * A job whose worker died is re-claimed once its lease expires.
 */

export type JobKind = 'agent_run' | 'index_source'

export type ClaimedJob = {
  id: string
  kind: JobKind
  payload: Prisma.JsonValue
  attempts: number
  max_attempts: number
}

export type JobHandler = {
  run: (payload: Prisma.JsonValue, meta: { attempt: number; maxAttempts: number }) => Promise<void>
  /** Called once when the job gives up for good (so its record can be marked failed). */
  onDead?: (payload: Prisma.JsonValue) => Promise<void>
}

const LEASE_SECONDS = 300

/** Queue a job. With a `dedupeKey`, a second enqueue of the same key is a no-op. */
export async function enqueue(
  kind: JobKind,
  payload: Prisma.InputJsonValue,
  opts: { dedupeKey?: string; communityId?: string; runAfter?: Date } = {},
): Promise<void> {
  const data = {
    kind,
    payload,
    community_id: opts.communityId ?? null,
    run_after: opts.runAfter ?? new Date(),
    dedupe_key: opts.dedupeKey ?? null,
  }
  if (!opts.dedupeKey) {
    await prisma.job.create({ data })
    return
  }
  // Re-queue a finished job with the same key (e.g. a lesson edited again).
  await prisma.job.upsert({
    where: { dedupe_key: opts.dedupeKey },
    create: data,
    update: { payload, status: 'queued', attempts: 0, run_after: data.run_after, last_error: null },
  })
}

/** Claim up to `limit` runnable jobs (queued and due, or running with an expired lease). */
export async function claimJobs(limit: number): Promise<ClaimedJob[]> {
  return prisma.$queryRaw<ClaimedJob[]>`
    UPDATE jobs
    SET status = 'running',
        attempts = attempts + 1,
        lease_until = now() + make_interval(secs => ${LEASE_SECONDS}),
        updated_at = now()
    WHERE id IN (
      SELECT id FROM jobs
      WHERE (status = 'queued' AND run_after <= now())
         OR (status = 'running' AND lease_until < now() AND attempts < max_attempts)
      ORDER BY run_after
      LIMIT ${limit}
      FOR UPDATE SKIP LOCKED
    )
    RETURNING id, kind, payload, attempts, max_attempts
  `
}

/** Jobs whose worker died on their final attempt: mark them dead instead of retrying forever. */
async function reapExpired(): Promise<{ id: string; kind: JobKind; payload: Prisma.JsonValue }[]> {
  return prisma.$queryRaw`
    UPDATE jobs
    SET status = 'dead', lease_until = NULL, last_error = 'Lease expired on the final attempt.', updated_at = now()
    WHERE status = 'running' AND lease_until < now() AND attempts >= max_attempts
    RETURNING id, kind, payload
  `
}

async function markDone(id: string): Promise<void> {
  // Only a still-running job is marked done: if it was re-queued mid-run (the
  // same lesson edited again), that newer request must still run.
  await prisma.job.updateMany({ where: { id, status: 'running' }, data: { status: 'done', lease_until: null, last_error: null } })
}

/** Returns true when the job is now dead. */
async function markFailed(job: ClaimedJob, err: unknown): Promise<boolean> {
  const message = err instanceof Error ? err.message : String(err)
  const dead = job.attempts >= job.max_attempts
  await prisma.job.update({
    where: { id: job.id },
    data: {
      status: dead ? 'dead' : 'queued',
      lease_until: null,
      run_after: dead ? undefined : nextRunAfter(job.attempts),
      last_error: message.slice(0, 2000),
    },
  })
  return dead
}

async function notifyDead(handlers: Record<JobKind, JobHandler>, kind: JobKind, payload: Prisma.JsonValue): Promise<void> {
  try {
    await handlers[kind]?.onDead?.(payload)
  } catch (err) {
    console.error('[jobs] onDead failed', { kind, err })
  }
}

/**
 * Run due jobs until none are left or the deadline passes. Each job runs in
 * its own try/catch: one failure never blocks the rest.
 */
export async function drainJobs(
  handlers: Record<JobKind, JobHandler>,
  opts: { batch?: number; deadlineMs?: number } = {},
): Promise<{ ran: number; failed: number }> {
  const deadline = Date.now() + (opts.deadlineMs ?? 60_000)
  let ran = 0
  let failed = 0
  for (const dead of await reapExpired()) await notifyDead(handlers, dead.kind, dead.payload)
  while (Date.now() < deadline) {
    const jobs = await claimJobs(opts.batch ?? 5)
    if (jobs.length === 0) break
    for (const job of jobs) {
      const handler = handlers[job.kind]
      try {
        if (!handler) throw new Error(`No handler for job kind "${job.kind}"`)
        await handler.run(job.payload, { attempt: job.attempts, maxAttempts: job.max_attempts })
        await markDone(job.id)
        ran++
      } catch (err) {
        console.error('[jobs] job failed', { id: job.id, kind: job.kind, attempt: job.attempts, err })
        if (await markFailed(job, err)) await notifyDead(handlers, job.kind, job.payload)
        failed++
      }
    }
  }
  return { ran, failed }
}
