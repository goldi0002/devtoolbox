export type UuidVersion = 'v4' | 'v7' | 'nil' | 'max'
export type UuidWrap = 'none' | 'braces' | 'double' | 'single'
export type UuidSeparator = 'newline' | 'comma' | 'space' | 'json'

export const MAX_UUID_COUNT = 1000
export const DEFAULT_UUID_COUNT = 5

export type RandomBytesFn = (size: number) => Uint8Array

const defaultRandomBytes: RandomBytesFn = size => crypto.getRandomValues(new Uint8Array(size))

export function clampUuidCount(value: number): number {
  if (!Number.isFinite(value)) return 1
  return Math.min(MAX_UUID_COUNT, Math.max(1, Math.round(value)))
}

const hex = (bytes: Uint8Array) => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')

export function bytesToUuid(bytes: Uint8Array): string {
  const h = hex(bytes)
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

export function buildV4Bytes(random: Uint8Array): Uint8Array {
  const b = new Uint8Array(random.slice(0, 16))
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  return b
}

export function buildV7Bytes(timestampMs: number, random: Uint8Array): Uint8Array {
  const b = new Uint8Array(16)
  let ts = Math.floor(timestampMs)
  for (let i = 5; i >= 0; i--) {
    b[i] = ts % 256
    ts = Math.floor(ts / 256)
  }
  b.set(random.slice(0, 10), 6)
  b[6] = (b[6] & 0x0f) | 0x70
  b[8] = (b[8] & 0x3f) | 0x80
  return b
}

export interface GenerateUuidOptions {
  randomBytes?: RandomBytesFn
  nowMs?: number
}

/** Generates `count` lowercase, hyphenated UUIDs. Call from event handlers or effects only (it reads the clock and the CSPRNG). */
export function generateUuids(version: UuidVersion, count: number, options: GenerateUuidOptions = {}): string[] {
  const n = clampUuidCount(count)
  const random = options.randomBytes ?? defaultRandomBytes
  if (version === 'nil') return Array.from({ length: n }, () => '00000000-0000-0000-0000-000000000000')
  if (version === 'max') return Array.from({ length: n }, () => 'ffffffff-ffff-ffff-ffff-ffffffffffff')
  if (version === 'v4') return Array.from({ length: n }, () => bytesToUuid(buildV4Bytes(random(16))))
  const now = options.nowMs ?? Date.now()
  // Same millisecond for the whole batch; sorting keeps the list time-ordered as v7 promises.
  return Array.from({ length: n }, () => bytesToUuid(buildV7Bytes(now, random(10)))).sort()
}

export interface UuidFormat {
  uppercase: boolean
  hyphens: boolean
  wrap: UuidWrap
}

export const DEFAULT_FORMAT: UuidFormat = { uppercase: false, hyphens: true, wrap: 'none' }

export function formatUuid(uuid: string, fmt: UuidFormat): string {
  let out = fmt.hyphens ? uuid : uuid.replace(/-/g, '')
  if (fmt.uppercase) out = out.toUpperCase()
  if (fmt.wrap === 'braces') return `{${out}}`
  if (fmt.wrap === 'double') return `"${out}"`
  if (fmt.wrap === 'single') return `'${out}'`
  return out
}

/** Formats every UUID and joins them. JSON output is always a valid array of strings, so a quote wrapper is not applied twice. */
export function formatUuidList(uuids: string[], fmt: UuidFormat, separator: UuidSeparator): string {
  if (uuids.length === 0) return ''
  if (separator === 'json') {
    const plain: UuidFormat = { ...fmt, wrap: fmt.wrap === 'braces' ? 'braces' : 'none' }
    return JSON.stringify(
      uuids.map(u => formatUuid(u, plain)),
      null,
      2,
    )
  }
  const list = uuids.map(u => formatUuid(u, fmt))
  if (separator === 'comma') return list.join(', ')
  if (separator === 'space') return list.join(' ')
  return list.join('\n')
}

export interface UuidInspection {
  valid: boolean
  error?: string
  canonical: string
  version: number | null
  versionLabel: string
  variantLabel: string
  timestampMs: number | null
  isoDate: string | null
}

const INVALID: UuidInspection = {
  valid: false,
  canonical: '',
  version: null,
  versionLabel: '—',
  variantLabel: '—',
  timestampMs: null,
  isoDate: null,
}

const VERSION_NAMES: Record<number, string> = {
  1: 'Version 1 (Gregorian time + node)',
  2: 'Version 2 (DCE security)',
  3: 'Version 3 (MD5 name-based)',
  4: 'Version 4 (random)',
  5: 'Version 5 (SHA-1 name-based)',
  6: 'Version 6 (reordered Gregorian time)',
  7: 'Version 7 (Unix time-ordered)',
  8: 'Version 8 (custom)',
}

// 100ns ticks between 1582-10-15 and 1970-01-01.
const GREGORIAN_OFFSET_TICKS = BigInt('122192928000000000')

/** Strips braces, quotes and `urn:uuid:`, then decodes the 16 bytes. */
export function inspectUuid(raw: string): UuidInspection {
  const trimmed = raw.trim()
  if (!trimmed) return { ...INVALID, error: 'Paste a UUID to inspect it.' }
  const cleaned = trimmed.replace(/^urn:uuid:/i, '').replace(/^["'{]+|["'}]+$/g, '')
  const hyphenated = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cleaned)
  const plain = /^[0-9a-f]{32}$/i.test(cleaned)
  if (!hyphenated && !plain) {
    return { ...INVALID, error: 'Not a UUID: expected 32 hex digits, optionally grouped 8-4-4-4-12.' }
  }
  const h = cleaned.replace(/-/g, '').toLowerCase()
  const bytes = new Uint8Array(16)
  for (let i = 0; i < 16; i++) bytes[i] = parseInt(h.slice(i * 2, i * 2 + 2), 16)
  const canonical = bytesToUuid(bytes)

  if (h === '0'.repeat(32)) {
    return { valid: true, canonical, version: null, versionLabel: 'Nil UUID (all zero)', variantLabel: 'Special value', timestampMs: null, isoDate: null }
  }
  if (h === 'f'.repeat(32)) {
    return { valid: true, canonical, version: null, versionLabel: 'Max UUID (all one)', variantLabel: 'Special value', timestampMs: null, isoDate: null }
  }

  const version = bytes[6] >> 4
  const v = bytes[8]
  const variantLabel =
    (v & 0x80) === 0 ? 'NCS (legacy)' : (v & 0xc0) === 0x80 ? 'RFC 9562 (standard)' : (v & 0xe0) === 0xc0 ? 'Microsoft (legacy)' : 'Reserved'

  let timestampMs: number | null = null
  if (version === 7) {
    let ts = 0
    for (let i = 0; i < 6; i++) ts = ts * 256 + bytes[i]
    timestampMs = ts
  } else if (version === 1 || version === 6) {
    const b = (i: number) => BigInt(bytes[i])
    let ticks: bigint
    if (version === 1) {
      const low = (b(0) << BigInt(24)) | (b(1) << BigInt(16)) | (b(2) << BigInt(8)) | b(3)
      const mid = (b(4) << BigInt(8)) | b(5)
      const hi = ((b(6) & BigInt(15)) << BigInt(8)) | b(7)
      ticks = (hi << BigInt(48)) | (mid << BigInt(32)) | low
    } else {
      const high = (b(0) << BigInt(24)) | (b(1) << BigInt(16)) | (b(2) << BigInt(8)) | b(3)
      const mid = (b(4) << BigInt(8)) | b(5)
      const low = ((b(6) & BigInt(15)) << BigInt(8)) | b(7)
      ticks = (high << BigInt(28)) | (mid << BigInt(12)) | low
    }
    timestampMs = Number((ticks - GREGORIAN_OFFSET_TICKS) / BigInt(10000))
  }
  const date = timestampMs === null ? null : new Date(timestampMs)
  const isoDate = date && !Number.isNaN(date.getTime()) ? date.toISOString() : null

  return {
    valid: true,
    canonical,
    version,
    versionLabel: VERSION_NAMES[version] ?? `Version ${version} (unassigned)`,
    variantLabel,
    timestampMs: isoDate ? timestampMs : null,
    isoDate,
  }
}
