import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { contrastRatio, parseThemeTokens } from '../utils/contrast'

const css = fs.readFileSync(path.resolve(process.cwd(), 'src/css/global.css'), 'utf8')
const themes = parseThemeTokens(css)
const AA = 4.5

describe('contrastRatio', () => {
  it('matches the WCAG reference values', () => {
    expect(contrastRatio([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 5)
    expect(contrastRatio([255, 255, 255], [255, 255, 255])).toBe(1)
    expect(contrastRatio([118, 118, 118], [255, 255, 255])).toBeGreaterThan(4.5)
  })
})

describe('theme tokens', () => {
  const names = Object.keys(themes)

  it('parses every theme', () => {
    expect(names).toEqual(
      expect.arrayContaining(['light', 'dark', 'sepia', 'nord', 'terminal', 'toolbox4devs', 'dracula', 'solarized', 'rose', 'monokai']),
    )
  })

  describe.each(names)('%s', name => {
    const t = themes[name]

    it.each(['subtle', 'dim', 'light', 'bright'])('%s text reaches 4.5:1 on bg and surface', token => {
      expect(contrastRatio(t[token], t.bg)).toBeGreaterThanOrEqual(AA)
      expect(contrastRatio(t[token], t.surface)).toBeGreaterThanOrEqual(AA)
    })

    it('subtle stays quieter than dim', () => {
      expect(contrastRatio(t.subtle, t.bg)).toBeLessThan(contrastRatio(t.dim, t.bg))
      expect(contrastRatio(t.subtle, t.surface)).toBeLessThan(contrastRatio(t.dim, t.surface))
    })

    it('accent-fg on accent (active sidebar row) reaches 4.5:1', () => {
      expect(contrastRatio(t['accent-fg'], t.accent)).toBeGreaterThanOrEqual(AA)
    })
  })
})
