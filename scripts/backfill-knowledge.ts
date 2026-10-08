/**
 * Build Co-Host's knowledge index for one community (or all of them): lessons,
 * posts with staff replies, events and the About page. Safe to re-run: each
 * source is skipped when its content hash hasn't changed.
 *
 *   npx tsx --conditions=react-server scripts/backfill-knowledge.ts flag-skool
 *   npx tsx --conditions=react-server scripts/backfill-knowledge.ts --all
 *
 * `--conditions=react-server` resolves the `server-only` guard to its no-op
 * build, so the app's server modules can run from a script.
 *
 * Turning Co-Host on in Settings → Plugins queues the same indexing as a
 * background job; this script is for backfills and debugging.
 */
import * as dotenv from 'dotenv'
dotenv.config({ path: '.env.local' })
dotenv.config({ path: '.env' })

async function main() {
  const arg = process.argv[2]
  if (!arg) {
    console.error('Usage: backfill-knowledge.ts <community-slug> | --all')
    process.exit(1)
  }
  // Imported after dotenv so the Prisma client sees DATABASE_URL.
  const { prisma } = await import('../src/lib/prisma')
  const { indexCommunity } = await import('../src/server/agent/knowledge/indexer')

  const communities = await prisma.community.findMany({
    where: arg === '--all' ? {} : { slug: arg },
    select: { id: true, slug: true },
  })
  if (communities.length === 0) {
    console.error(`No community found for "${arg}".`)
    process.exit(1)
  }
  for (const c of communities) {
    const started = Date.now()
    const counts = await indexCommunity(c.id)
    const chunks = await prisma.knowledgeChunk.count({ where: { community_id: c.id } })
    console.log(
      `${c.slug}: ${counts.lessons} lessons, ${counts.posts} posts, ${counts.events} events → ${chunks} chunks (${Date.now() - started} ms)`,
    )
  }
  await prisma.$disconnect()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
