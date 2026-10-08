/**
 * Which tools a run may use. Decided in code from WHO triggered the run, never
 * by the model, so a prompt injection in a member's post can't unlock staff
 * tools. Pure.
 *
 * Tiers (plan §5): T0 read content every member can see · T1 read within the
 * principal's access · T2 write the answer bubble · T3 create proposals ·
 * T4 apply proposals (humans only) · T5 money reads (owner).
 */
export type Tier = 0 | 1 | 2 | 3 | 4 | 5

export type PolicyInput = {
  role: 'owner' | 'admin' | 'moderator' | null
  surface: 'post' | 'comment' | 'lesson' | 'desk' | 'mcp' | 'schedule'
}

export function maxTierFor(p: PolicyInput): Tier {
  // Answers to a tag are the same for everyone: read and reply only.
  if (p.surface === 'post' || p.surface === 'comment' || p.surface === 'lesson') return 2
  if (p.role === 'owner') return 5
  if (p.role === 'admin') return 3
  if (p.role === 'moderator') return 2
  return 2
}

export function allowedTools<T extends { name: string; tier: Tier }>(tools: T[], p: PolicyInput): T[] {
  const max = maxTierFor(p)
  return tools.filter((t) => t.tier <= max && t.tier !== 4)
}
