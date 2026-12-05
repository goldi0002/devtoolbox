import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import CssGradientGenerator from '../components/tools/web-tools/CssGradientGenerator'
import {
  GRADIENT_PRESETS,
  QUICK_ANGLES,
  buildCssVariable,
  buildGradientValue,
  buildTailwindClass,
  colorFromRandom,
  directionKeyword,
  distributeStops,
  gradientTextContrast,
  nudgePosition,
  normalizeHexColor,
  randomizeStopColors,
  reverseStops,
  DEFAULT_GRADIENT,
} from '../utils/cssGradient'

describe('output formats', () => {
  const value = buildGradientValue(DEFAULT_GRADIENT)

  it('builds a Tailwind arbitrary value with underscores and no spaces', () => {
    expect(buildTailwindClass(value)).toBe('bg-[linear-gradient(90deg,#6366f1_0%,#ec4899_100%)]')
    expect(buildTailwindClass('radial-gradient(circle at 50% 50%, #000000 0%, #ffffff 100%)')).toBe(
      'bg-[radial-gradient(circle_at_50%_50%,#000000_0%,#ffffff_100%)]',
    )
  })

  it('builds a CSS variable form', () => {
    expect(buildCssVariable(value)).toBe(
      '--gradient: linear-gradient(90deg, #6366f1 0%, #ec4899 100%);\nbackground: var(--gradient);',
    )
  })

  it('returns null when there is no gradient', () => {
    expect(buildTailwindClass(null)).toBeNull()
    expect(buildCssVariable(null)).toBeNull()
  })
})

describe('directionKeyword', () => {
  it('maps the eight compass angles', () => {
    expect(directionKeyword(0)).toBe('to top')
    expect(directionKeyword(90)).toBe('to right')
    expect(directionKeyword(135)).toBe('to bottom right')
    expect(directionKeyword(270)).toBe('to left')
    expect(directionKeyword(360)).toBe('to top')
  })
  it('is null for other angles', () => {
    expect(directionKeyword(37)).toBeNull()
  })
  it('every quick angle is a clean number', () => {
    expect(QUICK_ANGLES).toEqual([0, 45, 90, 135, 180, 270])
  })
})

describe('reverseStops and distributeStops', () => {
  const stops = [
    { color: '#ff0000', position: 0 },
    { color: '#00ff00', position: 20 },
    { color: '#0000ff', position: 100 },
  ]
  it('mirrors positions and keeps the list sorted', () => {
    expect(reverseStops(stops)).toEqual([
      { color: '#0000ff', position: 0 },
      { color: '#00ff00', position: 80 },
      { color: '#ff0000', position: 100 },
    ])
  })
  it('reversing twice restores the original', () => {
    expect(reverseStops(reverseStops(stops))).toEqual(stops)
  })
  it('distributes evenly', () => {
    expect(distributeStops(stops).map(s => s.position)).toEqual([0, 50, 100])
    expect(distributeStops([...stops, { color: '#ffffff', position: 40 }]).map(s => s.position)).toEqual([0, 33.33, 66.67, 100])
  })
  it('does not mutate its input', () => {
    const copy = JSON.parse(JSON.stringify(stops))
    reverseStops(stops)
    distributeStops(stops)
    expect(stops).toEqual(copy)
  })
})

describe('randomness', () => {
  it('always yields a valid hex from any input', () => {
    for (const r of [0, 0.25, 0.5, 0.999, 1, -1, NaN, Infinity]) {
      expect(normalizeHexColor(colorFromRandom(r))).not.toBeNull()
    }
  })
  it('is deterministic for a given random value', () => {
    expect(colorFromRandom(0)).toBe('#e23636')
    expect(colorFromRandom(0.5)).toBe(colorFromRandom(0.5))
  })
  it('randomizes colors but keeps positions and count', () => {
    let n = 0
    const out = randomizeStopColors(DEFAULT_GRADIENT.stops, () => (n += 0.3))
    expect(out.map(s => s.position)).toEqual([0, 100])
    expect(out.every(s => normalizeHexColor(s.color) !== null)).toBe(true)
    expect(out[0].color).not.toBe(DEFAULT_GRADIENT.stops[0].color)
  })
})

describe('nudgePosition', () => {
  it('moves and clamps', () => {
    expect(nudgePosition(50, 10)).toBe(60)
    expect(nudgePosition(99.5, 5)).toBe(100)
    expect(nudgePosition(2, -5)).toBe(0)
  })
})

describe('gradientTextContrast', () => {
  it('white on black and black on white are extreme', () => {
    const c = gradientTextContrast([
      { color: '#000000', position: 0 },
      { color: '#000000', position: 100 },
    ])
    expect(c?.white).toBeCloseTo(21, 0)
    expect(c?.black).toBeCloseTo(1, 0)
  })
  it('takes the worst case along the gradient', () => {
    const c = gradientTextContrast([
      { color: '#000000', position: 0 },
      { color: '#ffffff', position: 100 },
    ])
    expect(c?.white).toBeCloseTo(1, 0)
    expect(c?.black).toBeCloseTo(1, 0)
  })
  it('is null without two valid stops', () => {
    expect(gradientTextContrast([{ color: '#fff', position: 0 }, { color: 'nope', position: 100 }])).toBeNull()
  })
})

describe('CssGradientGenerator markup', () => {
  const html = renderToStaticMarkup(createElement(CssGradientGenerator))

  it('renders the type switch, presets and live regions', () => {
    expect(html).toContain('role="radiogroup"')
    for (const label of ['Linear', 'Radial', 'Conic']) expect(html).toContain(label)
    for (const preset of GRADIENT_PRESETS) expect(html).toContain(`aria-label="${preset.name}"`)
    expect(html).toContain('aria-live="polite"')
    expect(html).toContain('background: linear-gradient(90deg, #6366f1 0%, #ec4899 100%);')
  })

  it('renders output tabs', () => {
    expect(html).toContain('role="tablist"')
    expect(html).toContain('Tailwind')
  })
})
