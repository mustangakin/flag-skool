import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient }

// Each serverless instance gets its own pool. In Supabase's session pooler
// (port 5432) every open client holds one of only 15 slots, so a handful of
// warm instances exhausted it (EMAXCONNSESSION in prod). Runtime must use the
// transaction pooler (port 6543, ?pgbouncer=true); 5432 is for migrations/CLI.
// Keep the per-instance pool small and release idle clients quickly.
const POOL_MAX = 3
const IDLE_TIMEOUT_MS = 5_000

function createPrismaClient(): PrismaClient {
  const adapter = new PrismaPg({
    connectionString: process.env.DATABASE_URL!,
    max: POOL_MAX,
    idleTimeoutMillis: IDLE_TIMEOUT_MS,
  })
  return new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  })
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient()

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma
