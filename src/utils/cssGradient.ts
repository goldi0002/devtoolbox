import { contrastRatio } from './contrast'

/** Gradient kinds the generator can build. */
export type GradientType = 'linear' | 'radial' | 'conic'

/** Shape of a radial gradient. */
export type RadialShape = 'circle' | 'ellipse'

export const GRADIENT_TYPE_LABELS: Record<GradientType, string> = {
  linear: 'Linear',
  radial: 'Radial',
  conic: 'Conic',
}

export const RADIAL_SHAPE_LABELS: Record<RadialShape, string> = {
  circle: 'Circle',
  ellipse: 'Ellipse',
}

/** A gradient needs at least two stops, and the editor caps the count to keep the form usable. */
export const MIN_STOPS = 2
export const MAX_STOPS = 8

/** A color stop. `color` is the text the user typed; `position` is a percentage along the gradient. */
export interface ColorStop {
  color: string
  position: number
}

export interface GradientConfig {
  type: GradientType
  /** Degrees, 0 to 360. Used by linear (direction) and conic (start angle). */
  angle: number
  /** Used by radial gradients only. */
  shape: RadialShape
  /** Horizontal center, percentage. Used by radial and conic gradients. */
  x: number
  /** Vertical center, percentage. Used by radial and conic gradients. */
  y: number
  stops: ColorStop[]
}

export interface GradientPreset {
  id: string
  name: string
  config: GradientConfig
}

export const DEFAULT_GRADIENT: GradientConfig = {
  type: 'linear',
  angle: 90,
  shape: 'circle',
  x: 50,
  y: 50,
  stops: [
    { color: '#6366f1', position: 0 },
    { color: '#ec4899', position: 100 },
  ],
}

const HEX_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i

/**
 * Returns the color as lowercase #rrggbb, expanding #rgb shorthand.
 * Returns null when the text is not a 3- or 6-digit hex color.
 */
export function normalizeHexColor(value: string): string | null {
  const trimmed = value.trim()
  if (!HEX_COLOR.test(trimmed)) return null
  let digits = trimmed.slice(1).toLowerCase()
  if (digits.length === 3) digits = digits.split('').map(ch => ch + ch).join('')
  return `#${digits}`
}

/** Clamps an angle to 0–360 degrees. Non-finite input (NaN, Infinity) becomes 0. */
export function clampAngle(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.min(360, Math.max(0, value))
}

/** Clamps a percentage to 0–100. Non-finite input becomes 0. */
export function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.min(100, Math.max(0, value))
}

/** Formats a number for CSS, rounded to two decimals with no trailing zeros. */
export function formatCssNumber(value: number): string {
  return String(Math.round(value * 100) / 100)
}

/** Returns a new array of stops sorted by position. Equal positions keep their original order. */
export function sortStops<T extends ColorStop>(stops: T[]): T[] {
  return stops
    .map((stop, index) => ({ stop, index }))
    .sort((a, b) => a.stop.position - b.stop.position || a.index - b.index)
    .map(({ stop }) => stop)
}

/**
 * Human-readable problems with a stop list, or an empty array when it can build a gradient.
 * Positions outside 0–100 are not reported because they are clamped when the CSS is built.
 */
export function validateStops(stops: ColorStop[]): string[] {
  const messages: string[] = []
  let validCount = 0
  stops.forEach((stop, index) => {
    if (normalizeHexColor(stop.color) === null) {
      messages.push(`Stop ${index + 1} is not a valid hex color. Use #rgb or #rrggbb.`)
    } else {
      validCount += 1
    }
  })
  if (validCount < MIN_STOPS) {
    messages.push(`A gradient needs at least ${MIN_STOPS} valid color stops.`)
  }
  return messages
}

/** Valid stops only, with normalized colors, clamped positions and sorted order. */
function usableStops(stops: ColorStop[]): ColorStop[] {
  const usable = stops.flatMap(stop => {
    const color = normalizeHexColor(stop.color)
    return color ? [{ color, position: clampPercent(stop.position) }] : []
  })
  return sortStops(usable)
}

/**
 * Builds the CSS gradient function, such as `linear-gradient(90deg, #6366f1 0%, #ec4899 100%)`.
 * Invalid stops are skipped. Returns null when fewer than two valid stops remain.
 */
export function buildGradientValue(config: GradientConfig): string | null {
  const stops = usableStops(config.stops)
  if (stops.length < MIN_STOPS) return null

  const colorList = stops
    .map(stop => `${stop.color} ${formatCssNumber(stop.position)}%`)
    .join(', ')
  const angle = formatCssNumber(clampAngle(config.angle))
  const x = formatCssNumber(clampPercent(config.x))
  const y = formatCssNumber(clampPercent(config.y))

  switch (config.type) {
    case 'linear':
      return `linear-gradient(${angle}deg, ${colorList})`
    case 'radial': {
      const shape = config.shape === 'ellipse' ? 'ellipse' : 'circle'
      return `radial-gradient(${shape} at ${x}% ${y}%, ${colorList})`
    }
    case 'conic':
      return `conic-gradient(from ${angle}deg at ${x}% ${y}%, ${colorList})`
    default:
      return null
  }
}

/** The full declaration to paste into a stylesheet, or null when the gradient cannot be built. */
export function buildBackgroundDeclaration(config: GradientConfig): string | null {
  const value = buildGradientValue(config)
  return value === null ? null : `background: ${value};`
}

/** Removes the stop at `index`, but never below the minimum. Returns the input array when refused. */
export function removeStopAt<T>(stops: T[], index: number): T[] {
  if (stops.length <= MIN_STOPS) return stops
  return stops.filter((_, i) => i !== index)
}

/** Averages two hex colors channel by channel. Falls back to mid gray if either is invalid. */
export function mixHexColors(a: string, b: string): string {
  const first = normalizeHexColor(a)
  const second = normalizeHexColor(b)
  if (!first || !second) return '#808080'
  const channels = [1, 3, 5].map(start => {
    const mixed = (parseInt(first.slice(start, start + 2), 16) + parseInt(second.slice(start, start + 2), 16)) / 2
    return Math.round(mixed).toString(16).padStart(2, '0')
  })
  return `#${channels.join('')}`
}

/**
 * A new stop placed at the midpoint of the widest gap between neighboring stops,
 * colored with the mix of those two neighbors. Used by the "Add color stop" button.
 */
export function createStopBetween(stops: ColorStop[]): ColorStop {
  const sorted = sortStops(stops.map(stop => ({ ...stop, position: clampPercent(stop.position) })))
  if (sorted.length < 2) return { color: '#ffffff', position: 50 }

  let widest = 0
  let widestGap = -Infinity
  for (let i = 0; i < sorted.length - 1; i += 1) {
    const gap = sorted[i + 1].position - sorted[i].position
    if (gap > widestGap) {
      widestGap = gap
      widest = i
    }
  }
  const from = sorted[widest]
  const to = sorted[widest + 1]
  return {
    color: mixHexColors(from.color, to.color),
    position: (from.position + to.position) / 2,
  }
}

/** Quick angle presets shown as chips next to the angle control. */
export const QUICK_ANGLES = [0, 45, 90, 135, 180, 270] as const

const DIRECTION_KEYWORDS: Record<number, string> = {
  0: 'to top',
  45: 'to top right',
  90: 'to right',
  135: 'to bottom right',
  180: 'to bottom',
  225: 'to bottom left',
  270: 'to left',
  315: 'to top left',
  360: 'to top',
}

/** The CSS direction keyword for a linear angle (for example 90 is "to right"), or null when it has none. */
export function directionKeyword(angle: number): string | null {
  return DIRECTION_KEYWORDS[Math.round(clampAngle(angle) * 100) / 100] ?? null
}

/**
 * Tailwind arbitrary-value class for a gradient value: spaces become underscores
 * and the space after each comma is dropped, as Tailwind requires.
 */
export function buildTailwindClass(value: string | null): string | null {
  if (value === null) return null
  return `bg-[${value.replace(/,\s+/g, ',').replace(/\s+/g, '_')}]`
}

/** The gradient as a CSS custom property plus the declaration that uses it. */
export function buildCssVariable(value: string | null): string | null {
  if (value === null) return null
  return `--gradient: ${value};\nbackground: var(--gradient);`
}

/** Mirrors the stop positions (p becomes 100 - p) so the gradient runs the other way. */
export function reverseStops<T extends ColorStop>(stops: T[]): T[] {
  return sortStops(stops.map(stop => ({ ...stop, position: 100 - clampPercent(stop.position) })))
}

/** Spaces the stops evenly from 0% to 100% in their current position order. */
export function distributeStops<T extends ColorStop>(stops: T[]): T[] {
  const sorted = sortStops(stops)
  if (sorted.length < 2) return sorted.map(stop => ({ ...stop, position: 0 }))
  const last = sorted.length - 1
  return sorted.map((stop, i) => ({ ...stop, position: Math.round((i / last) * 10000) / 100 }))
}

/** Moves a stop position by `delta` percentage points, kept within 0–100 and rounded to two decimals. */
export function nudgePosition(position: number, delta: number): number {
  return Math.round(clampPercent(clampPercent(position) + delta) * 100) / 100
}

function clampUnit(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.min(0.999999, Math.max(0, value))
}

/** Turns a random number in [0, 1) into a saturated #rrggbb color. Pure: the caller supplies the randomness. */
export function colorFromRandom(r: number): string {
  const hue = Math.floor(clampUnit(r) * 360)
  const s = 0.75
  const l = 0.55
  const a = s * Math.min(l, 1 - l)
  const channel = (n: number) => {
    const k = (n + hue / 30) % 12
    const v = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))
    return Math.round(v * 255).toString(16).padStart(2, '0')
  }
  return `#${channel(0)}${channel(8)}${channel(4)}`
}

/** Replaces every stop color with a random one, keeping positions. `random` returns numbers in [0, 1). */
export function randomizeStopColors<T extends ColorStop>(stops: T[], random: () => number): T[] {
  return stops.map(stop => ({ ...stop, color: colorFromRandom(random()) }))
}

function hexToRgb(hex: string): [number, number, number] {
  return [1, 3, 5].map(start => parseInt(hex.slice(start, start + 2), 16)) as [number, number, number]
}

export interface GradientTextContrast {
  /** Lowest contrast ratio of white text over any sampled point of the gradient. */
  white: number
  /** Lowest contrast ratio of black text over any sampled point of the gradient. */
  black: number
}

/**
 * Worst-case WCAG contrast of white and of black text over the gradient, sampled along the
 * stops (eight steps per segment, blended in sRGB). Returns null with fewer than two valid stops.
 */
export function gradientTextContrast(stops: ColorStop[]): GradientTextContrast | null {
  const usable = usableStops(stops)
  if (usable.length < MIN_STOPS) return null
  let white = Infinity
  let black = Infinity
  for (let i = 0; i < usable.length - 1; i += 1) {
    const from = hexToRgb(usable[i].color)
    const to = hexToRgb(usable[i + 1].color)
    for (let step = 0; step <= 8; step += 1) {
      const t = step / 8
      const rgb = [0, 1, 2].map(c => from[c] + (to[c] - from[c]) * t) as [number, number, number]
      white = Math.min(white, contrastRatio(rgb, [255, 255, 255]))
      black = Math.min(black, contrastRatio(rgb, [0, 0, 0]))
    }
  }
  return { white, black }
}

export const GRADIENT_PRESETS: GradientPreset[] = [
  {
    id: 'sunset',
    name: 'Sunset',
    config: {
      ...DEFAULT_GRADIENT,
      type: 'linear',
      angle: 135,
      stops: [
        { color: '#ff7e5f', position: 0 },
        { color: '#feb47b', position: 100 },
      ],
    },
  },
  {
    id: 'aurora',
    name: 'Aurora',
    config: {
      ...DEFAULT_GRADIENT,
      type: 'linear',
      angle: 90,
      stops: [
        { color: '#22d3ee', position: 0 },
        { color: '#a78bfa', position: 50 },
        { color: '#f472b6', position: 100 },
      ],
    },
  },
  {
    id: 'spotlight',
    name: 'Spotlight',
    config: {
      ...DEFAULT_GRADIENT,
      type: 'radial',
      shape: 'ellipse',
      x: 50,
      y: 20,
      stops: [
        { color: '#fef3c7', position: 0 },
        { color: '#1f2937', position: 100 },
      ],
    },
  },
  {
    id: 'ocean-depth',
    name: 'Ocean depth',
    config: {
      ...DEFAULT_GRADIENT,
      type: 'radial',
      shape: 'circle',
      x: 30,
      y: 30,
      stops: [
        { color: '#38bdf8', position: 0 },
        { color: '#1e3a8a', position: 100 },
      ],
    },
  },
  {
    id: 'color-wheel',
    name: 'Color wheel',
    config: {
      ...DEFAULT_GRADIENT,
      type: 'conic',
      angle: 0,
      x: 50,
      y: 50,
      stops: [
        { color: '#ef4444', position: 0 },
        { color: '#eab308', position: 17 },
        { color: '#22c55e', position: 33 },
        { color: '#06b6d4', position: 50 },
        { color: '#3b82f6', position: 67 },
        { color: '#d946ef', position: 83 },
        { color: '#ef4444', position: 100 },
      ],
    },
  },
]
