// Pure helpers for the Timestamp Converter. Nothing here reads the clock implicitly:
// callers pass `nowMs` so results are deterministic and safe to test.

export type DetectedKind = 'empty' | 'seconds' | 'milliseconds' | 'iso' | 'local-string' | 'invalid'

export interface DetectResult {
  kind: DetectedKind
  date: Date | null
  error: string
}

export const INVALID_INPUT_MESSAGE = 'Enter a valid Unix timestamp, ISO string, or browser-readable date.'

const ISO_RE = /^[+-]?\d{4,6}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/i

export function detectInput(value: string): DetectResult {
  const trimmed = value.trim()
  if (!trimmed) return { kind: 'empty', date: null, error: '' }

  if (/^-?\d+$/.test(trimmed)) {
    const numeric = Number(trimmed)
    const isSeconds = trimmed.replace('-', '').length <= 10
    const date = new Date(isSeconds ? numeric * 1000 : numeric)
    if (!Number.isNaN(date.getTime())) {
      return { kind: isSeconds ? 'seconds' : 'milliseconds', date, error: '' }
    }
  }

  const parsed = new Date(trimmed)
  if (!Number.isNaN(parsed.getTime())) {
    return { kind: ISO_RE.test(trimmed) ? 'iso' : 'local-string', date: parsed, error: '' }
  }
  return { kind: 'invalid', date: null, error: INVALID_INPUT_MESSAGE }
}

export function describeKind(kind: DetectedKind): string {
  switch (kind) {
    case 'seconds': return 'Unix seconds'
    case 'milliseconds': return 'Unix milliseconds'
    case 'iso': return 'ISO 8601 date'
    case 'local-string': return 'local date string'
    case 'invalid': return 'not recognised'
    default: return 'nothing yet'
  }
}

export const LOCAL_ZONE = 'local'

export const ZONE_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: LOCAL_ZONE, label: 'Local (browser)' },
  { value: 'UTC', label: 'UTC' },
  { value: 'America/Los_Angeles', label: 'Los Angeles' },
  { value: 'America/New_York', label: 'New York' },
  { value: 'America/Sao_Paulo', label: 'Sao Paulo' },
  { value: 'Europe/London', label: 'London' },
  { value: 'Europe/Berlin', label: 'Berlin' },
  { value: 'Asia/Kolkata', label: 'Kolkata' },
  { value: 'Asia/Singapore', label: 'Singapore' },
  { value: 'Asia/Tokyo', label: 'Tokyo' },
  { value: 'Australia/Sydney', label: 'Sydney' },
]

export function isValidZone(zone: string): boolean {
  if (zone === LOCAL_ZONE) return true
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone })
    return true
  } catch {
    return false
  }
}

export interface FormattedDate {
  unixSeconds: string
  unixMilliseconds: string
  iso: string
  utc: string
  local: string
  localeDate: string
  localeTime: string
  zoneName: string
}

function timeZoneAbbreviation(date: Date, timeZone: string | undefined): string {
  const part = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'short' })
    .formatToParts(date)
    .find(p => p.type === 'timeZoneName')
  return part?.value ?? ''
}

export function formatDate(date: Date, zone: string = LOCAL_ZONE): FormattedDate {
  const timeZone = zone === LOCAL_ZONE || !isValidZone(zone) ? undefined : zone
  const ms = date.getTime()
  return {
    unixSeconds: Math.floor(ms / 1000).toString(),
    unixMilliseconds: ms.toString(),
    iso: date.toISOString(),
    utc: date.toUTCString(),
    local: date.toLocaleString(undefined, { timeZone }),
    localeDate: date.toLocaleDateString(undefined, { timeZone }),
    localeTime: date.toLocaleTimeString(undefined, { timeZone }),
    zoneName: timeZoneAbbreviation(date, timeZone),
  }
}

const UNITS: ReadonlyArray<[Intl.RelativeTimeFormatUnit, number]> = [
  ['year', 365 * 86_400_000],
  ['month', 30 * 86_400_000],
  ['week', 7 * 86_400_000],
  ['day', 86_400_000],
  ['hour', 3_600_000],
  ['minute', 60_000],
  ['second', 1000],
]

/** "3 days ago", "in 2 hours", or "just now" within a second. */
export function relativeTime(targetMs: number, nowMs: number): string {
  const diff = targetMs - nowMs
  if (Math.abs(diff) < 1000) return 'just now'
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
  for (const [unit, size] of UNITS) {
    if (Math.abs(diff) >= size) return rtf.format(Math.trunc(diff / size), unit)
  }
  return 'just now'
}

export const OFFSETS: ReadonlyArray<{ label: string; ms: number }> = [
  { label: '-1d', ms: -86_400_000 },
  { label: '-1h', ms: -3_600_000 },
  { label: '+1h', ms: 3_600_000 },
  { label: '+1d', ms: 86_400_000 },
]

/** Shift `baseMs` by `deltaMs`; returns null when the result is outside the Date range. */
export function shiftTimestamp(baseMs: number, deltaMs: number): number | null {
  const next = baseMs + deltaMs
  return Number.isNaN(new Date(next).getTime()) ? null : next
}

export interface ClockReadout {
  seconds: string
  milliseconds: string
  iso: string
}

export function clockReadout(nowMs: number): ClockReadout {
  return {
    seconds: Math.floor(nowMs / 1000).toString(),
    milliseconds: nowMs.toString(),
    iso: new Date(nowMs).toISOString(),
  }
}
