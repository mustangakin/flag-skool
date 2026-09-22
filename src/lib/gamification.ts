/**
 * Skool-style gamification. Members earn 1 point per like received. Points map
 * to levels 1–9 via fixed cumulative thresholds (mirrors Skool's curve).
 */

/** Minimum cumulative points required to be AT each level (index 0 = level 1). */
export const LEVEL_THRESHOLDS = [0, 5, 20, 65, 155, 515, 2015, 8015, 33015] as const

export const MAX_LEVEL = LEVEL_THRESHOLDS.length // 9

/** Display names for levels 1–9 (index 0 = level 1). */
export const LEVEL_NAMES = [
  'Newcomer',
  'Rookie',
  'Contributor',
  'Regular',
  'Veteran',
  'Expert',
  'Leader',
  'Legend',
  'Pioneer',
] as const

/** Level at which direct messaging unlocks (Skool-style level gate). */
export const CHAT_UNLOCK_LEVEL = 2

export function levelName(level: number): string {
  return LEVEL_NAMES[Math.min(Math.max(level, 1), MAX_LEVEL) - 1]
}

/** The level (1–9) a member is at for a given point total. */
export function computeLevel(points: number): number {
  const safe = Math.max(0, Math.floor(points))
  let level = 1
  for (let i = 0; i < LEVEL_THRESHOLDS.length; i++) {
    if (safe >= LEVEL_THRESHOLDS[i]) level = i + 1
    else break
  }
  return level
}

/** Points still needed to reach the next level, or 0 at max level. */
export function pointsToNextLevel(points: number): number {
  const level = computeLevel(points)
  if (level >= MAX_LEVEL) return 0
  return LEVEL_THRESHOLDS[level] - Math.max(0, Math.floor(points))
}

/** A member can open a course when their level meets the course's unlock level. */
export function canAccessCourse(memberLevel: number, unlockLevel: number): boolean {
  return memberLevel >= unlockLevel
}

/** Progress (0–1) through the current level toward the next. 1 at max level. */
export function levelProgress(points: number): number {
  const level = computeLevel(points)
  if (level >= MAX_LEVEL) return 1
  const start = LEVEL_THRESHOLDS[level - 1]
  const end = LEVEL_THRESHOLDS[level]
  const safe = Math.max(0, Math.floor(points))
  return (safe - start) / (end - start)
}

export type LevelGuideRow = { level: number; name: string; minPoints: number; unlocks: string[] }

/**
 * One row per level for the "How points work" explainer: the points needed to
 * reach it and what it opens (chat, level-locked courses). Level 1 lists
 * nothing, since every member starts with it.
 */
export function levelGuide({
  chatUnlockLevel,
  levelCourses,
}: {
  chatUnlockLevel: number
  levelCourses: { title: string; unlockLevel: number }[]
}): LevelGuideRow[] {
  return LEVEL_THRESHOLDS.map((minPoints, i) => {
    const level = i + 1
    const unlocks =
      level === 1
        ? []
        : [
            ...(level === chatUnlockLevel ? ['Chat with members'] : []),
            ...levelCourses.filter((c) => c.unlockLevel === level).map((c) => c.title),
          ]
    return { level, name: levelName(level), minPoints, unlocks }
  })
}
