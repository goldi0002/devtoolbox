import { describe, it, expect } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import ColorConverter from '../components/tools/web-tools/ColorConverter'
import {
  NAMED_COLORS, contrastAgainst, exactColorName, formatColor, getTintShadeScale, nearestColorName,
  parseColorInput, pushRecent, readableText, rgbToHwb, rgbToOklch,
} from '../utils/colorExtras'

describe('parseColorInput', () => {
  it('parses CSS names and keeps plain parsing intact', () => {
    expect(parseColorInput('RebeccaPurple').hex).toBe('#663399')
    expect(parseColorInput('#7c3aed').hex).toBe('#7C3AED')
    expect(parseColorInput('nope').error).toBeTruthy()
    expect(Object.keys(NAMED_COLORS)).toHaveLength(148)
  })
  it('reads alpha from hex8, rgba and hsla', () => {
    expect(parseColorInput('#FF000080').alpha).toBe(0.5)
    expect(parseColorInput('#f008').hex).toBe('#FF0000')
    const rgba = parseColorInput('rgba(255, 0, 0, 0.25)')
    expect(rgba.hex).toBe('#FF0000')
    expect(rgba.alpha).toBe(0.25)
    expect(parseColorInput('hsla(120, 100%, 25%, 50%)')).toMatchObject({ hex: '#008000', alpha: 0.5 })
  })
  it('parses hwb', () => {
    expect(parseColorInput('hwb(0 0% 0%)').hex).toBe('#FF0000')
    expect(parseColorInput('hwb(0 100% 0%)').hex).toBe('#FFFFFF')
  })
})

describe('conversions', () => {
  it('converts to HWB and OKLCH', () => {
    expect(rgbToHwb({ r: 255, g: 0, b: 0 })).toEqual({ h: 0, w: 0, b: 0 })
    const white = rgbToOklch({ r: 255, g: 255, b: 255 })
    expect(white.l).toBeCloseTo(1, 2)
    expect(white.c).toBeLessThan(0.001)
    const red = rgbToOklch({ r: 255, g: 0, b: 0 })
    expect(red.l).toBeCloseTo(0.628, 2)
    expect(red.c).toBeCloseTo(0.258, 2)
    expect(red.h).toBeCloseTo(29.2, 0)
  })
  it('formats every representation', () => {
    const f = Object.fromEntries(formatColor(parseColorInput('#FF0000')).map(x => [x.key, x.value]))
    expect(f.hex).toBe('#FF0000')
    expect(f.rgb).toBe('rgb(255, 0, 0)')
    expect(f.hsl).toBe('hsl(0, 100%, 50%)')
    expect(f.name).toBe('red')
    const a = Object.fromEntries(formatColor(parseColorInput('rgba(255,0,0,0.5)')).map(x => [x.key, x.value]))
    expect(a.hex).toBe('#FF000080')
    expect(a.rgb).toBe('rgba(255, 0, 0, 0.5)')
  })
  it('finds names', () => {
    expect(exactColorName('#000080')).toBe('navy')
    expect(exactColorName('#123456')).toBeNull()
    expect(nearestColorName({ r: 254, g: 1, b: 1 })).toBe('red')
  })
})

describe('contrast, scale, recents', () => {
  it('reports WCAG results', () => {
    const [white, black] = contrastAgainst({ r: 0, g: 0, b: 0 })
    expect(white.ratio).toBe(21)
    expect(white.aaaNormal).toBe(true)
    expect(black.ratio).toBe(1)
    expect(black.aaLarge).toBe(false)
  })
  it('picks readable text', () => {
    expect(readableText({ r: 0, g: 0, b: 0 })).toBe('#FFFFFF')
    expect(readableText({ r: 255, g: 255, b: 0 })).toBe('#000000')
  })
  it('builds a 9-step scale around the base', () => {
    const scale = getTintShadeScale({ r: 100, g: 100, b: 100 })
    expect(scale).toHaveLength(9)
    expect(scale[4]).toMatchObject({ hex: '#646464', isBase: true })
    expect(scale[0].hex).toBe('#E0E0E0')
    expect(scale[8].hex).toBe('#141414')
  })
  it('keeps recents unique and capped', () => {
    expect(pushRecent(['#AAAAAA', '#BBBBBB'], '#bbbbbb')).toEqual(['#BBBBBB', '#AAAAAA'])
    expect(pushRecent(Array.from({ length: 8 }, (_, i) => `#00000${i}`), '#FFFFFF')).toHaveLength(8)
  })
})

describe('ColorConverter markup', () => {
  it('renders labelled controls and the default color', () => {
    const html = renderToStaticMarkup(createElement(ColorConverter))
    expect(html).toContain('Color picker')
    expect(html).toContain('aria-live="polite"')
    expect(html).toContain('Use shade 20% color')
    expect(html).toContain('#7C3AED')
  })
})
