/** Pure helpers for the Hash Comparator: normalisation options, algorithm guessing and a character-level diff. */
import { hexToBase64, normalizeExpected } from './hashing'

export interface CompareOptions {
  ignoreCase: boolean
  ignoreWhitespace: boolean
  stripPrefixes: boolean
}

export const DEFAULT_OPTIONS: CompareOptions = { ignoreCase: true, ignoreWhitespace: true, stripPrefixes: true }

const HEX = /^[0-9a-f]+$/i
const BASE64 = /^[A-Za-z0-9+/_-]+={0,2}$/

/**
 * Cleans one pasted hash. Prefix stripping reuses `normalizeExpected` (sha256: prefixes, 0x, colons,
 * trailing filename). Case is only folded for hex: Base64 is case-sensitive, so lowercasing it would
 * hide real differences.
 */
export function normalizeHashValue(raw: string, options: CompareOptions): string {
  let s = raw.trim()
  if (options.stripPrefixes) s = normalizeExpected(s.replace(/^(md5|crc32|sha-?224)\s*[:=]\s*/i, ''))
  if (options.ignoreWhitespace) s = s.replace(/\s+/g, '')
  if (options.ignoreCase && HEX.test(s)) s = s.toLowerCase()
  return s
}

export interface Detection {
  label: string
  encoding: 'hex' | 'base64'
}

const HEX_LENGTHS: Record<number, string> = { 8: 'CRC32', 32: 'MD5', 40: 'SHA-1', 56: 'SHA-224', 64: 'SHA-256', 96: 'SHA-384', 128: 'SHA-512' }
const BASE64_LENGTHS: Record<number, string> = { 24: 'MD5', 28: 'SHA-1', 44: 'SHA-256', 64: 'SHA-384', 88: 'SHA-512' }
const BASE64_UNPADDED: Record<number, string> = { 22: 'MD5', 27: 'SHA-1', 43: 'SHA-256', 86: 'SHA-512' }

/** Guesses the algorithm from length and charset. Only a hint: many algorithms share a length. */
export function detectAlgorithm(normalized: string): Detection | null {
  if (!normalized) return null
  if (HEX.test(normalized)) {
    const label = HEX_LENGTHS[normalized.length]
    return label ? { label, encoding: 'hex' } : null
  }
  if (BASE64.test(normalized)) {
    const padded = normalized.endsWith('=')
    const label = padded || normalized.length === 64 ? BASE64_LENGTHS[normalized.length] : (BASE64_UNPADDED[normalized.length] ?? BASE64_LENGTHS[normalized.length])
    return label ? { label, encoding: 'base64' } : null
  }
  return null
}

export function detectionText(d: Detection | null, length: number): string {
  if (length === 0) return 'Empty'
  if (!d) return 'Unknown format'
  return `Looks like ${d.label} (${d.encoding === 'hex' ? 'hex' : 'Base64'})`
}

function canonicalBase64(s: string): string {
  return s.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '')
}

/** True when one value is hex and the other is the Base64 of the same bytes. */
export function equivalentEncodings(a: string, b: string): boolean {
  const pair = (hex: string, other: string) =>
    HEX.test(hex) && hex.length % 2 === 0 && BASE64.test(other) && canonicalBase64(hexToBase64(hex.toLowerCase())) === canonicalBase64(other)
  return pair(a, b) || pair(b, a)
}

export interface DiffRun {
  text: string
  diff: boolean
}

export interface DiffResult {
  /** Index of the first differing character, or -1 when identical. */
  firstIndex: number
  /** Positions that differ, counting characters missing from the shorter string. */
  count: number
  runsA: DiffRun[]
  runsB: DiffRun[]
}

function toRuns(s: string, flags: boolean[]): DiffRun[] {
  const runs: DiffRun[] = []
  for (let i = 0; i < s.length; i++) {
    const last = runs[runs.length - 1]
    if (last && last.diff === flags[i]) last.text += s[i]
    else runs.push({ text: s[i], diff: flags[i] })
  }
  return runs
}

/** Position-by-position comparison. Extra trailing characters of the longer string count as differences. */
export function diffStrings(a: string, b: string): DiffResult {
  const max = Math.max(a.length, b.length)
  const flags: boolean[] = []
  let firstIndex = -1
  let count = 0
  for (let i = 0; i < max; i++) {
    const d = a[i] !== b[i]
    flags.push(d)
    if (d) {
      count++
      if (firstIndex < 0) firstIndex = i
    }
  }
  return { firstIndex, count, runsA: toRuns(a, flags), runsB: toRuns(b, flags) }
}

export type HashComparison =
  | { status: 'waiting'; reason: string; a: string; b: string }
  | { status: 'match'; kind: 'exact' | 'encoding'; reason: string; a: string; b: string; detA: Detection | null; detB: Detection | null }
  | { status: 'mismatch'; reason: string; hint: string; a: string; b: string; detA: Detection | null; detB: Detection | null; diff: DiffResult }

export function compareHashes(rawA: string, rawB: string, options: CompareOptions): HashComparison {
  const a = normalizeHashValue(rawA, options)
  const b = normalizeHashValue(rawB, options)
  if (!a || !b) {
    const missing = !a && !b ? 'Hash A and Hash B' : !a ? 'Hash A' : 'Hash B'
    return { status: 'waiting', reason: `Enter ${missing} to compare.`, a, b }
  }
  const detA = detectAlgorithm(a)
  const detB = detectAlgorithm(b)
  if (a === b) {
    return { status: 'match', kind: 'exact', reason: `Both values are identical after normalisation (${a.length} characters).`, a, b, detA, detB }
  }
  if (equivalentEncodings(a, b)) {
    return { status: 'match', kind: 'encoding', reason: 'The values are the same digest written in hex and in Base64.', a, b, detA, detB }
  }
  const diff = diffStrings(a, b)
  let hint = ''
  if (a.length !== b.length) {
    hint = detA && detB && detA.label !== detB.label
      ? `Lengths differ (${a.length} vs ${b.length}): this looks like ${detA.label} against ${detB.label}, so they are probably different algorithms.`
      : `Lengths differ (${a.length} vs ${b.length}): the values may use different algorithms or one may be truncated.`
  }
  const reason = `The values differ at ${diff.count} ${diff.count === 1 ? 'position' : 'positions'}, starting at character ${diff.firstIndex + 1}.`
  return { status: 'mismatch', reason, hint, a, b, detA, detB, diff }
}
