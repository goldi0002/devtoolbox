/**
 * Checks that JSON.parse does not report: a leading byte order mark, duplicate object
 * keys (JSON.parse keeps the last one silently) and numbers that lose precision when
 * read as IEEE-754 doubles (integers beyond 2^53, more than 17 significant digits).
 * Pure and dependency-free so it can be tested in node.
 */

export interface JsonWarning {
  kind: 'duplicate-key' | 'precision-loss'
  /** JSONPath-like location, e.g. $.data[0].id */
  path: string
  /** The duplicated key or the number as written in the source. */
  token: string
  line: number
  column: number
}

export interface JsonInspection {
  warnings: JsonWarning[]
  /** True when more warnings existed than were returned. */
  truncated: boolean
}

const BOM = '﻿'

export function stripBom(text: string): { text: string; hadBom: boolean } {
  return text.startsWith(BOM) ? { text: text.slice(1), hadBom: true } : { text, hadBom: false }
}

/** True when the number literal cannot be represented exactly by a JS number. */
export function losesPrecision(literal: string): boolean {
  const m = /^-?(\d+)(?:\.(\d+))?(?:[eE][+-]?\d+)?$/.exec(literal)
  if (!m) return false
  const [, intPart, fracPart = ''] = m
  if (!fracPart && !/[eE]/.test(literal)) {
    if (intPart.length < 16) return false
    try {
      return BigInt(literal) !== BigInt(Number(literal))
    } catch {
      return false
    }
  }
  const digits = (intPart + fracPart).replace(/^0+/, '').replace(/0+$/, '')
  return digits.length > 17
}

function keySegment(key: string): string {
  return /^[A-Za-z_$][\w$]*$/.test(key) ? `.${key}` : `[${JSON.stringify(key)}]`
}

/**
 * Scans text that JSON.parse already accepted. Behaviour on invalid JSON is unspecified
 * (it never throws, but warnings may be incomplete).
 */
export function inspectJson(text: string, maxWarnings = 50): JsonInspection {
  const warnings: JsonWarning[] = []
  let truncated = false
  type Frame = { kind: 'object'; keys: Set<string>; key: string | null; expectKey: boolean } | { kind: 'array'; index: number }
  const stack: Frame[] = []
  let line = 1
  let lineStart = 0

  const pathOf = (): string => {
    let p = '$'
    for (const f of stack) {
      if (f.kind === 'array') p += `[${f.index}]`
      else if (f.key !== null) p += keySegment(f.key)
    }
    return p
  }
  const push = (w: Omit<JsonWarning, 'line' | 'column'>, at: number) => {
    if (warnings.length >= maxWarnings) {
      truncated = true
      return
    }
    warnings.push({ ...w, line, column: at - lineStart + 1 })
  }

  let i = 0
  const n = text.length
  while (i < n) {
    const c = text.charCodeAt(i)
    if (c === 10) {
      line++
      lineStart = i + 1
      i++
      continue
    }
    const top = stack[stack.length - 1]
    if (c === 34) {
      // string
      const start = i
      i++
      let hasEscape = false
      while (i < n) {
        const d = text.charCodeAt(i)
        if (d === 92) {
          hasEscape = true
          i += 2
          continue
        }
        if (d === 34) break
        i++
      }
      i++
      if (top && top.kind === 'object' && top.expectKey) {
        const raw = text.slice(start, i)
        let key: string
        try {
          key = hasEscape ? JSON.parse(raw) : raw.slice(1, -1)
        } catch {
          key = raw.slice(1, -1)
        }
        if (top.keys.has(key)) {
          top.key = key
          push({ kind: 'duplicate-key', path: pathOf(), token: key }, start)
        }
        top.keys.add(key)
        top.key = key
        top.expectKey = false
      }
      continue
    }
    if (c === 45 || (c >= 48 && c <= 57)) {
      const start = i
      i++
      while (i < n) {
        const d = text.charCodeAt(i)
        if ((d >= 48 && d <= 57) || d === 46 || d === 101 || d === 69 || d === 43 || d === 45) i++
        else break
      }
      const literal = text.slice(start, i)
      if (literal.length >= 16 && losesPrecision(literal)) {
        push({ kind: 'precision-loss', path: pathOf(), token: literal }, start)
      }
      continue
    }
    if (c === 123) stack.push({ kind: 'object', keys: new Set(), key: null, expectKey: true })
    else if (c === 91) stack.push({ kind: 'array', index: 0 })
    else if (c === 125 || c === 93) stack.pop()
    else if (c === 44 && top) {
      if (top.kind === 'array') top.index++
      else top.expectKey = true
    }
    i++
  }
  return { warnings, truncated }
}

/** One-line human summary of the warnings, or null when there are none. */
export function summarizeWarnings(inspection: JsonInspection): string[] {
  const dup = inspection.warnings.filter(w => w.kind === 'duplicate-key')
  const num = inspection.warnings.filter(w => w.kind === 'precision-loss')
  const more = inspection.truncated ? ' (first matches shown)' : ''
  const out: string[] = []
  if (dup.length) {
    const list = dup.slice(0, 3).map(w => `"${w.token}" at ${w.path} (line ${w.line})`).join(', ')
    out.push(`Duplicate key${dup.length > 1 ? 's' : ''}: ${list}${dup.length > 3 ? ` and ${dup.length - 3} more` : ''}${more}. JSON.parse keeps only the last value, so earlier values are dropped from the output.`)
  }
  if (num.length) {
    const list = num.slice(0, 3).map(w => `${w.token} at ${w.path} (line ${w.line})`).join(', ')
    out.push(`Number${num.length > 1 ? 's' : ''} beyond JavaScript precision: ${list}${num.length > 3 ? ` and ${num.length - 3} more` : ''}${more}. The output shows the nearest representable value; keep such IDs as strings.`)
  }
  return out
}
