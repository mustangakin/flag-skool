import { timingSafeEqual } from 'node:crypto'
import { NextResponse } from 'next/server'
import { runDueJobs } from '@/server/agent/jobs'

export const runtime = 'nodejs'
export const maxDuration = 300

function authorized(header: string | null): boolean {
  const secret = process.env.CRON_SECRET
  if (!secret || !header) return false
  const expected = Buffer.from(`Bearer ${secret}`)
  const given = Buffer.from(header)
  return expected.length === given.length && timingSafeEqual(expected, given)
}

/**
 * Safety net for the job queue: runs any job the immediate kick missed (a
 * function cut short, a retry whose backoff has passed). Called every minute by
 * Vercel Cron or Supabase pg_cron with `Authorization: Bearer $CRON_SECRET`.
 */
export async function GET(request: Request) {
  if (!authorized(request.headers.get('authorization'))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const result = await runDueJobs({ deadlineMs: 250_000 })
  return NextResponse.json(result)
}
