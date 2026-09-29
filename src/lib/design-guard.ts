/**
 * Static checks behind DESIGN.md: styling must go through the semantic tokens.
 * Run over every source file by src/lib/__tests__/design-guard.test.ts.
 */

export type DesignViolation = {
  rule: 'raw-palette' | 'banned-hue' | 'gradient' | 'bounce' | 'uppercase'
  line: number
  match: string
}

const PALETTE =
  'red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|slate|gray|zinc|neutral|stone|pink|rose|fuchsia'

const RULES: { rule: DesignViolation['rule']; pattern: RegExp; classOnly?: boolean }[] = [
  // Colour comes from tokens (bg-surface, text-fg-muted, bg-accent); never the raw Tailwind palette.
  {
    rule: 'raw-palette',
    pattern: new RegExp(`\\b(?:bg|text|border|ring|outline|fill|stroke|from|via|to|divide|shadow|accent|decoration)-(?:${PALETTE})-\\d{2,3}\\b`, 'g'),
  },
  // The generic "AI purple" family is off-brand entirely.
  { rule: 'banned-hue', pattern: /\b[a-z-]*-(?:indigo|violet|purple)-\d{2,3}\b/g },
  { rule: 'gradient', pattern: /\bbg-(?:gradient|linear|radial|conic)-[\w-]+/g },
  { rule: 'bounce', pattern: /\banimate-bounce\b/g },
  // Sentence case everywhere; the one small-caps label style is the `eyebrow` utility.
  { rule: 'uppercase', pattern: /\buppercase\b/g, classOnly: true },
]

/** Files whose output is an image, not UI: they may use gradients. */
const GRADIENT_ALLOWLIST = [/opengraph-image\.tsx$/, /twitter-image\.tsx$/, /og-card\.tsx$/, /(?:^|\/)(?:apple-)?icon\.tsx$/]

export function findDesignViolations(source: string, file: string): DesignViolation[] {
  const gradientsAllowed = GRADIENT_ALLOWLIST.some((re) => re.test(file))
  return source.split('\n').flatMap((text, i) => {
    return RULES.flatMap(({ rule, pattern, classOnly }) => {
      if (rule === 'gradient' && gradientsAllowed) return []
      // Only class lists: the word itself is fine in copy ("an uppercase letter").
      if (classOnly && !/className=|Classes\s*=/.test(text)) return []
      return [...text.matchAll(pattern)].map((m) => ({ rule, line: i + 1, match: m[0] }))
    })
  })
}
