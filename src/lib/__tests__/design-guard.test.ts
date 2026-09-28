import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'
import { findDesignViolations } from '@/lib/design-guard'

describe('findDesignViolations', () => {
  it('flags raw Tailwind palette colours', () => {
    const v = findDesignViolations('<p className="text-red-500 bg-slate-900">x</p>', 'a.tsx')
    expect(v.map((x) => x.rule)).toEqual(['raw-palette', 'raw-palette'])
  })

  it('flags indigo, violet and purple anywhere in a class list', () => {
    const v = findDesignViolations('<div className="ring-violet-400/50" />', 'a.tsx')
    expect(v.some((x) => x.rule === 'banned-hue')).toBe(true)
  })

  it('flags gradients outside the allowlist', () => {
    expect(findDesignViolations('<div className="bg-gradient-to-br from-accent" />', 'src/components/x.tsx')).toHaveLength(1)
    expect(findDesignViolations('<div className="bg-linear-to-r" />', 'src/components/x.tsx')).toHaveLength(1)
  })

  it('allows gradients in OG image routes', () => {
    expect(findDesignViolations('<div className="bg-gradient-to-br" />', 'src/app/opengraph-image.tsx')).toEqual([])
  })

  it('flags animate-bounce', () => {
    expect(findDesignViolations('<span className="animate-bounce" />', 'a.tsx')[0]?.rule).toBe('bounce')
  })

  it('flags uppercase in class lists but not the word in copy', () => {
    expect(findDesignViolations('<p className="text-xs uppercase tracking-wide">x</p>', 'a.tsx')[0]?.rule).toBe('uppercase')
    expect(findDesignViolations('hint="Use an uppercase letter"', 'a.tsx')).toEqual([])
  })

  it('passes token utilities', () => {
    expect(findDesignViolations('<p className="bg-surface text-fg-muted border-border bg-accent-soft">x</p>', 'a.tsx')).toEqual([])
  })

  it('reports the line number', () => {
    const v = findDesignViolations('const a = 1\n<p className="text-blue-600" />', 'a.tsx')
    expect(v[0]?.line).toBe(2)
  })
})

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return name === '__tests__' ? [] : sourceFiles(path)
    return /\.(tsx|ts)$/.test(name) ? [path] : []
  })
}

describe('design guard over src/', () => {
  it('finds no off-system styling', () => {
    const root = join(__dirname, '..', '..')
    const violations = sourceFiles(root).flatMap((file) => {
      const rel = relative(join(root, '..'), file)
      return findDesignViolations(readFileSync(file, 'utf8'), rel).map((v) => `${rel}:${v.line} ${v.rule} "${v.match}"`)
    })
    expect(violations).toEqual([])
  })
})
