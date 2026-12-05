import { contrastRatio } from './contrast'
import { hexToRgb, hslToRgb, parseColor, rgbToHex, rgbToHsl, type ColorState, type Rgb } from './color'

const NAMED_SOURCE =
  'aliceblue:f0f8ff,antiquewhite:faebd7,aqua:00ffff,aquamarine:7fffd4,azure:f0ffff,beige:f5f5dc,bisque:ffe4c4,black:000000,blanchedalmond:ffebcd,blue:0000ff,blueviolet:8a2be2,brown:a52a2a,burlywood:deb887,cadetblue:5f9ea0,chartreuse:7fff00,chocolate:d2691e,coral:ff7f50,cornflowerblue:6495ed,cornsilk:fff8dc,crimson:dc143c,cyan:00ffff,darkblue:00008b,darkcyan:008b8b,darkgoldenrod:b8860b,darkgray:a9a9a9,darkgreen:006400,darkgrey:a9a9a9,darkkhaki:bdb76b,darkmagenta:8b008b,darkolivegreen:556b2f,darkorange:ff8c00,darkorchid:9932cc,darkred:8b0000,darksalmon:e9967a,darkseagreen:8fbc8f,darkslateblue:483d8b,darkslategray:2f4f4f,darkslategrey:2f4f4f,darkturquoise:00ced1,darkviolet:9400d3,deeppink:ff1493,deepskyblue:00bfff,dimgray:696969,dimgrey:696969,dodgerblue:1e90ff,firebrick:b22222,floralwhite:fffaf0,forestgreen:228b22,fuchsia:ff00ff,gainsboro:dcdcdc,ghostwhite:f8f8ff,gold:ffd700,goldenrod:daa520,gray:808080,green:008000,greenyellow:adff2f,grey:808080,honeydew:f0fff0,hotpink:ff69b4,indianred:cd5c5c,indigo:4b0082,ivory:fffff0,khaki:f0e68c,lavender:e6e6fa,lavenderblush:fff0f5,lawngreen:7cfc00,lemonchiffon:fffacd,lightblue:add8e6,lightcoral:f08080,lightcyan:e0ffff,lightgoldenrodyellow:fafad2,lightgray:d3d3d3,lightgreen:90ee90,lightgrey:d3d3d3,lightpink:ffb6c1,lightsalmon:ffa07a,lightseagreen:20b2aa,lightskyblue:87cefa,lightslategray:778899,lightslategrey:778899,lightsteelblue:b0c4de,lightyellow:ffffe0,lime:00ff00,limegreen:32cd32,linen:faf0e6,magenta:ff00ff,maroon:800000,mediumaquamarine:66cdaa,mediumblue:0000cd,mediumorchid:ba55d3,mediumpurple:9370db,mediumseagreen:3cb371,mediumslateblue:7b68ee,mediumspringgreen:00fa9a,mediumturquoise:48d1cc,mediumvioletred:c71585,midnightblue:191970,mintcream:f5fffa,mistyrose:ffe4e1,moccasin:ffe4b5,navajowhite:ffdead,navy:000080,oldlace:fdf5e6,olive:808000,olivedrab:6b8e23,orange:ffa500,orangered:ff4500,orchid:da70d6,palegoldenrod:eee8aa,palegreen:98fb98,paleturquoise:afeeee,palevioletred:db7093,papayawhip:ffefd5,peachpuff:ffdab9,peru:cd853f,pink:ffc0cb,plum:dda0dd,powderblue:b0e0e6,purple:800080,rebeccapurple:663399,red:ff0000,rosybrown:bc8f8f,royalblue:4169e1,saddlebrown:8b4513,salmon:fa8072,sandybrown:f4a460,seagreen:2e8b57,seashell:fff5ee,sienna:a0522d,silver:c0c0c0,skyblue:87ceeb,slateblue:6a5acd,slategray:708090,slategrey:708090,snow:fffafa,springgreen:00ff7f,steelblue:4682b4,tan:d2b48c,teal:008080,thistle:d8bfd8,tomato:ff6347,turquoise:40e0d0,violet:ee82ee,wheat:f5deb3,white:ffffff,whitesmoke:f5f5f5,yellow:ffff00,yellowgreen:9acd32'

export const NAMED_COLORS: Record<string, string> = Object.fromEntries(
  NAMED_SOURCE.split(',').map(entry => {
    const [name, hex] = entry.split(':')
    return [name, `#${hex.toUpperCase()}`]
  }),
)

/** Exact CSS named color for a HEX value, if one exists (first alphabetical alias). */
export function exactColorName(hex: string): string | null {
  const upper = hex.toUpperCase()
  for (const [name, value] of Object.entries(NAMED_COLORS)) if (value === upper) return name
  return null
}

/** Closest CSS named color by RGB distance. */
export function nearestColorName(rgb: Rgb): string {
  let best = 'black'
  let bestDist = Infinity
  for (const [name, value] of Object.entries(NAMED_COLORS)) {
    const c = hexToRgb(value)!
    const d = (c.r - rgb.r) ** 2 + (c.g - rgb.g) ** 2 + (c.b - rgb.b) ** 2
    if (d < bestDist) {
      bestDist = d
      best = name
    }
  }
  return best
}

export type ParsedColor = ColorState & { alpha: number }

const clamp01 = (n: number) => Math.min(Math.max(n, 0), 1)

/** Parses HEX (3/4/6/8 digits), rgb[a](), hsl[a](), hwb() and CSS names, including alpha. */
export function parseColorInput(input: string): ParsedColor {
  const trimmed = input.trim()
  const lower = trimmed.toLowerCase()
  if (NAMED_COLORS[lower]) {
    return { ...parseColor(NAMED_COLORS[lower]), alpha: 1 }
  }
  if (lower === 'transparent') return { ...parseColor('#000000'), alpha: 0 }

  if (/^#?[0-9a-f]{4}$|^#?[0-9a-f]{8}$/.test(lower)) {
    const digits = lower.replace(/^#/, '')
    const full = digits.length === 4 ? digits.split('').map(c => c + c).join('') : digits
    return { ...parseColor(`#${full.slice(0, 6)}`), alpha: Math.round((parseInt(full.slice(6), 16) / 255) * 100) / 100 }
  }

  const fn = /^(rgba?|hsla?)\s*\(([^)]*)\)\s*$/.exec(lower)
  if (fn) {
    const parts = fn[2].split(/[\s,/]+/).filter(Boolean)
    if (parts.length === 4) {
      const raw = parts[3]
      const alpha = raw.endsWith('%') ? parseFloat(raw) / 100 : parseFloat(raw)
      if (!Number.isNaN(alpha)) {
        return { ...parseColor(`${fn[1].slice(0, 3)}(${parts.slice(0, 3).join(', ')})`), alpha: clamp01(alpha) }
      }
    }
  }

  const hwb = /^hwb\(\s*(-?\d+(?:\.\d+)?)(?:deg)?[\s,]+(\d+(?:\.\d+)?)%[\s,]+(\d+(?:\.\d+)?)%\s*\)$/.exec(lower)
  if (hwb) {
    const [h, w, b] = [Number(hwb[1]), Number(hwb[2]), Number(hwb[3])]
    if (w <= 100 && b <= 100) {
      const k = w + b > 100 ? 100 / (w + b) : 1
      const wf = (w * k) / 100
      const bf = (b * k) / 100
      const base = hslToRgb({ h, s: 100, l: 50 })
      const mix = (v: number) => v * (1 - wf - bf) + wf * 255
      return { ...parseColor(rgbToHex({ r: mix(base.r), g: mix(base.g), b: mix(base.b) })), alpha: 1 }
    }
  }

  return { ...parseColor(trimmed), alpha: 1 }
}

export function rgbToHwb(rgb: Rgb): { h: number; w: number; b: number } {
  const { h } = rgbToHsl(rgb)
  const w = Math.min(rgb.r, rgb.g, rgb.b) / 255
  const b = 1 - Math.max(rgb.r, rgb.g, rgb.b) / 255
  return { h, w: Math.round(w * 100), b: Math.round(b * 100) }
}

const toLinear = (v: number) => {
  const s = v / 255
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}

/** sRGB to OKLCH (Bjorn Ottosson's OKLab matrices). */
export function rgbToOklch(rgb: Rgb): { l: number; c: number; h: number } {
  const r = toLinear(rgb.r)
  const g = toLinear(rgb.g)
  const b = toLinear(rgb.b)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  const c = Math.sqrt(A * A + B * B)
  let h = (Math.atan2(B, A) * 180) / Math.PI
  if (h < 0) h += 360
  return { l: L, c, h: c < 0.0004 ? 0 : h }
}

export interface ColorFormat {
  key: string
  label: string
  value: string
}

/** Every copyable text form of a color. */
export function formatColor(color: ParsedColor): ColorFormat[] {
  const { rgb, hsl, hex, alpha } = color
  const a = alpha < 1
  const aText = String(Math.round(alpha * 100) / 100)
  const hwb = rgbToHwb(rgb)
  const ok = rgbToOklch(rgb)
  const name = exactColorName(hex)
  const alphaHex = Math.round(alpha * 255).toString(16).padStart(2, '0').toUpperCase()
  return [
    { key: 'hex', label: 'HEX', value: a ? `${hex}${alphaHex}` : hex },
    { key: 'rgb', label: 'RGB', value: a ? `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${aText})` : `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})` },
    { key: 'hsl', label: 'HSL', value: a ? `hsla(${hsl.h}, ${hsl.s}%, ${hsl.l}%, ${aText})` : `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)` },
    { key: 'hwb', label: 'HWB', value: `hwb(${hwb.h} ${hwb.w}% ${hwb.b}%${a ? ` / ${aText}` : ''})` },
    {
      key: 'oklch',
      label: 'OKLCH',
      value: `oklch(${(ok.l * 100).toFixed(1)}% ${ok.c.toFixed(3)} ${ok.h.toFixed(1)}${a ? ` / ${aText}` : ''})`,
    },
    { key: 'name', label: 'CSS name', value: name ?? `~ ${nearestColorName(rgb)}` },
  ]
}

const WHITE: [number, number, number] = [255, 255, 255]
const BLACK: [number, number, number] = [0, 0, 0]
const asTuple = (rgb: Rgb): [number, number, number] => [rgb.r, rgb.g, rgb.b]

export interface ContrastResult {
  against: 'white' | 'black'
  ratio: number
  aaNormal: boolean
  aaaNormal: boolean
  aaLarge: boolean
  aaaLarge: boolean
}

export function contrastAgainst(rgb: Rgb): ContrastResult[] {
  return ([['white', WHITE], ['black', BLACK]] as const).map(([against, other]) => {
    const ratio = contrastRatio(asTuple(rgb), other)
    return {
      against,
      ratio: Math.round(ratio * 100) / 100,
      aaNormal: ratio >= 4.5,
      aaaNormal: ratio >= 7,
      aaLarge: ratio >= 3,
      aaaLarge: ratio >= 4.5,
    }
  })
}

/** Black or white, whichever reads better on the given background. */
export function readableText(rgb: Rgb): '#000000' | '#FFFFFF' {
  return contrastRatio(asTuple(rgb), WHITE) >= contrastRatio(asTuple(rgb), BLACK) ? '#FFFFFF' : '#000000'
}

export interface ScaleStep {
  label: string
  hex: string
  isBase: boolean
}

/** 9-step scale: 4 tints (mix with white), the base, 4 shades (mix with black). */
export function getTintShadeScale(rgb: Rgb): ScaleStep[] {
  const mix = (target: number, t: number): Rgb => ({
    r: rgb.r + (target - rgb.r) * t,
    g: rgb.g + (target - rgb.g) * t,
    b: rgb.b + (target - rgb.b) * t,
  })
  const steps: ScaleStep[] = []
  for (let i = 4; i >= 1; i--) steps.push({ label: `tint ${i * 20}%`, hex: rgbToHex(mix(255, i * 0.2)), isBase: false })
  steps.push({ label: 'base', hex: rgbToHex(rgb), isBase: true })
  for (let i = 1; i <= 4; i++) steps.push({ label: `shade ${i * 20}%`, hex: rgbToHex(mix(0, i * 0.2)), isBase: false })
  return steps
}

/** Adds a color to the front of a recent list, de-duplicated and capped. */
export function pushRecent(recent: string[], hex: string, max = 8): string[] {
  const upper = hex.toUpperCase()
  return [upper, ...recent.filter(h => h !== upper)].slice(0, max)
}
