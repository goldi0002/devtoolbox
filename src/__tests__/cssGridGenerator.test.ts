import { describe, expect, it } from 'vitest'
import {
  GRID_PRESETS,
  buildGridCss,
  buildGridHtml,
  buildGridTailwind,
  normalizeArea,
} from '../utils/cssGridGenerator'

describe('cssGridGenerator', () => {
  it('clamps area coordinates inside grid bounds', () => {
    const normalized = normalizeArea(
      { id: 'a', label: 'A', colStart: 10, colSpan: 5, rowStart: 3, rowSpan: 4 },
      4,
      2,
    )
    expect(normalized).toEqual({
      id: 'a',
      label: 'A',
      colStart: 4,
      colSpan: 1,
      rowStart: 2,
      rowSpan: 1,
    })
  })

  it('generates valid CSS matching the Two-Column preset', () => {
    const preset = GRID_PRESETS.find(p => p.id === 'two-col')!
    expect(buildGridCss(preset.config)).toBe(
      [
        '.grid-layout {',
        '  display: grid;',
        '  grid-template-columns: repeat(12, minmax(0, 1fr));',
        '  grid-template-rows: repeat(1, minmax(160px, auto));',
        '  gap: 16px 24px;',
        '}',
        '',
        '.grid-content {',
        '  grid-column: 1 / span 8;',
        '  grid-row: 1;',
        '}',
        '',
        '.grid-sidebar {',
        '  grid-column: 9 / span 4;',
        '  grid-row: 1;',
        '}',
      ].join('\n'),
    )
  })

  it('builds HTML and Tailwind grid markup', () => {
    const preset = GRID_PRESETS[0]
    expect(buildGridHtml(preset.config)).toContain('<div class="grid-layout">')
    expect(buildGridHtml(preset.config)).toContain('<div class="grid-header">Header</div>')
    const tw = buildGridTailwind(preset.config)
    expect(tw).toContain('grid-cols-4')
    expect(tw).toContain('col-start-1 col-span-4 row-start-1')
  })
})
