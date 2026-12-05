import { contrastRatio, type Rgb } from './contrast'

export type ScanSeverity = 'info' | 'warn' | 'poor'
export type ScanLevel = 'good' | 'warn' | 'poor'

export interface ScanReliabilityInput {
  fgColor: string
  bgColor: string
  transparentBg: boolean
  /** Quiet zone in modules. */
  margin: number
  /** Effective error-correction level (already forced to H when a logo is used). */
  errorLevel: 'L' | 'M' | 'Q' | 'H'
  hasLogo: boolean
  payloadLength: number
}

export interface ScanIssue {
  id: string
  severity: ScanSeverity
  message: string
}

export interface ScanReliability {
  level: ScanLevel
  /** Foreground/background contrast, or null when it cannot be computed (transparent or invalid colour). */
  contrast: number | null
  issues: ScanIssue[]
}

/** Parses `#rgb` / `#rrggbb` (with or without the hash). Returns null for anything else. */
export function parseHexColor(value: string): Rgb | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value.trim())
  if (!m) return null
  const h = m[1].length === 3 ? m[1].replace(/./g, (c) => c + c) : m[1]
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
}

function luminanceOrder(fg: Rgb, bg: Rgb): boolean {
  // true when the pattern is lighter than the background (inverted code)
  const sum = (c: Rgb) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
  return sum(fg) > sum(bg)
}

/** Scan-reliability heuristics from the current QR settings. Pure and deterministic. */
export function assessScanReliability(input: ScanReliabilityInput): ScanReliability {
  const issues: ScanIssue[] = []
  const fg = parseHexColor(input.fgColor)
  const bg = input.transparentBg ? null : parseHexColor(input.bgColor)
  let contrast: number | null = null

  if (input.transparentBg) {
    issues.push({
      id: 'transparent',
      severity: 'warn',
      message: 'Transparent background: scanning depends on what sits behind the code. Keep it light and plain.',
    })
  } else if (!fg || !bg) {
    issues.push({ id: 'color-invalid', severity: 'warn', message: 'Enter colours as hex (for example #000000) to check contrast.' })
  } else {
    contrast = contrastRatio(fg, bg)
    if (contrast < 3) {
      issues.push({ id: 'contrast', severity: 'poor', message: `Low contrast (${contrast.toFixed(1)}:1): scanners may fail. Aim for 4:1 or more.` })
    } else if (contrast < 4.5) {
      issues.push({ id: 'contrast', severity: 'warn', message: `Moderate contrast (${contrast.toFixed(1)}:1): some cameras may struggle in poor light.` })
    }
    if (luminanceOrder(fg, bg)) {
      issues.push({ id: 'inverted', severity: 'warn', message: 'Light pattern on a dark background: some scanner apps cannot read inverted codes.' })
    }
  }

  if (input.margin < 2) {
    issues.push({ id: 'quiet-zone', severity: 'poor', message: `Quiet zone is only ${input.margin} module${input.margin === 1 ? '' : 's'}: scanners may not find the code edges.` })
  } else if (input.margin < 4) {
    issues.push({ id: 'quiet-zone', severity: 'warn', message: `Quiet zone of ${input.margin} modules is below the 4 recommended by the QR standard.` })
  }

  if (input.payloadLength > 1000) {
    issues.push({ id: 'payload', severity: 'warn', message: 'Very long content makes a dense code: print it large or shorten the content.' })
  } else if (input.payloadLength > 300) {
    issues.push({ id: 'payload', severity: 'info', message: 'Long content makes a denser code: give it more print size.' })
  }

  if (input.hasLogo) {
    issues.push({ id: 'logo', severity: 'info', message: 'Centre logo hides modules (error correction is set to H). Test with a phone before printing.' })
  } else if (input.errorLevel === 'L') {
    issues.push({ id: 'ecc-low', severity: 'info', message: 'Level L tolerates the least damage. Use Q or H for printed or outdoor codes.' })
  }

  const level: ScanLevel = issues.some((i) => i.severity === 'poor') ? 'poor' : issues.some((i) => i.severity === 'warn') ? 'warn' : 'good'
  return { level, contrast, issues }
}

export const SCAN_LEVEL_LABEL: Record<ScanLevel, string> = {
  good: 'Scan reliability: good',
  warn: 'Scan reliability: check settings',
  poor: 'Scan reliability: likely to fail',
}
