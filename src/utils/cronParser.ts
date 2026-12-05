export interface CronParsedResult {
  isValid: boolean
  description: string
  nextRuns: string[]
  error?: string
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const MACROS: Record<string, string> = {
  '@yearly': '0 0 1 1 *',
  '@annually': '0 0 1 1 *',
  '@monthly': '0 0 1 * *',
  '@weekly': '0 0 * * 0',
  '@daily': '0 0 * * *',
  '@midnight': '0 0 * * *',
  '@hourly': '0 * * * *',
}

const MONTH_MAP: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12
}

const DAY_MAP: Record<string, number> = {
  sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6
}

export interface FieldSpec {
  label: string
  min: number
  max: number
  names?: Record<string, number>
  allowQuestion?: boolean
}

export const FIELD_SPECS: FieldSpec[] = [
  { label: 'minute', min: 0, max: 59 },
  { label: 'hour', min: 0, max: 23 },
  { label: 'day-of-month', min: 1, max: 31, allowQuestion: true },
  { label: 'month', min: 1, max: 12, names: MONTH_MAP },
  { label: 'day-of-week', min: 0, max: 7, names: DAY_MAP, allowQuestion: true },
]

function rangeText(spec: FieldSpec): string {
  return spec.names ? `${spec.min}-${spec.max} or a name` : `${spec.min}-${spec.max}`
}

function parseFieldValue(token: string, spec: FieldSpec): number | string {
  if (spec.names && spec.names[token] !== undefined) return spec.names[token]
  if (/^\d+$/.test(token)) {
    const n = parseInt(token, 10)
    if (n < spec.min || n > spec.max) {
      return `Invalid ${spec.label} value "${token}": must be between ${spec.min} and ${spec.max}.`
    }
    return n
  }
  if (/[lw#]/.test(token) && /^[\dlw#]+$/.test(token)) {
    return `Invalid ${spec.label} value "${token}": L, W and # are not supported (use ${rangeText(spec)}).`
  }
  return `Invalid ${spec.label} value "${token}": expected ${rangeText(spec)}.`
}

/** Returns an error message for an invalid field, or null when the field is valid. */
export function validateCronField(field: string, spec: FieldSpec): string | null {
  if (field === '') return `${spec.label} field is empty.`
  if (field === '?') {
    return spec.allowQuestion ? null : `"?" is only allowed in the day-of-month and day-of-week fields, not ${spec.label}.`
  }
  for (const item of field.split(',')) {
    if (item === '') return `Invalid ${spec.label} field "${field}": empty list item.`
    const [base, step, ...extra] = item.split('/')
    if (extra.length > 0) return `Invalid ${spec.label} field "${item}": too many "/" characters.`
    if (step !== undefined) {
      if (!/^\d+$/.test(step) || parseInt(step, 10) < 1) {
        return `Invalid ${spec.label} step "${step}": must be a positive integer.`
      }
    }
    if (base === '*') continue
    if (base === '') return `Invalid ${spec.label} field "${item}": missing value.`
    const bounds = base.split('-')
    if (bounds.length > 2) return `Invalid ${spec.label} range "${base}": expected a-b.`
    const values: number[] = []
    for (const b of bounds) {
      const v = parseFieldValue(b, spec)
      if (typeof v === 'string') return v
      values.push(v)
    }
    if (values.length === 2 && values[0] > values[1]) {
      return `Invalid ${spec.label} range "${base}": start must not be greater than end.`
    }
  }
  return null
}

/** Vixie cron: a field starting with `*` (or Quartz `?`, normalized to `*`) is unrestricted. */
function isUnrestricted(field: string): boolean {
  return field.startsWith('*')
}

export function parseCronExpression(rawCron: string, from: Date = new Date()): CronParsedResult {
  let cron = rawCron.trim().toLowerCase()
  if (MACROS[cron]) {
    cron = MACROS[cron]
  }

  const parts = cron.split(/\s+/)
  if (parts.length !== 5) {
    return {
      isValid: false,
      description: 'Invalid expression',
      nextRuns: [],
      error: 'Cron expression must contain exactly 5 fields (minute, hour, day-of-month, month, day-of-week) or a macro like @daily.'
    }
  }

  for (let i = 0; i < 5; i++) {
    const err = validateCronField(parts[i], FIELD_SPECS[i])
    if (err) {
      return { isValid: false, description: 'Invalid expression', nextRuns: [], error: err }
    }
  }

  // Quartz '?' means "no specific value"; treat it as '*'
  const [minute, hour, dayOfMonth, month, dayOfWeek] = parts.map(p => (p === '?' ? '*' : p))

  function parsePartValue(partVal: string, nameMap?: Record<string, number>): number {
    const cleaned = partVal.trim().toLowerCase()
    if (nameMap && nameMap[cleaned] !== undefined) {
      return nameMap[cleaned]
    }
    return parseInt(cleaned, 10)
  }

  function describePart(part: string, unit: string, names?: string[], nameMap?: Record<string, number>, offset = 0): string {
    if (part === '*') return `every ${unit}`
    const label = (tok: string): string => {
      if (!names) return tok
      const num = parsePartValue(tok, nameMap)
      return names[(num - offset + names.length) % names.length] ?? tok
    }
    if (part.startsWith('*/')) {
      return `every ${part.slice(2)} ${unit}s`
    }
    if (part.includes(',')) {
      return `at ${unit}s ${part.split(',').map(label).join(', ')}`
    }
    if (part.includes('/')) {
      const [base, step] = part.split('/')
      const start = base.includes('-') ? base.split('-').map(label).join(' through ') : `${label(base)} onward`
      return `every ${step} ${unit}s from ${start}`
    }
    if (part.includes('-')) {
      const [start, end] = part.split('-')
      return `from ${label(start)} through ${label(end)}`
    }
    return `at ${unit} ${label(part)}`
  }

  const descMinute = describePart(minute, 'minute')
  const descHour = describePart(hour, 'hour')
  const descDay = describePart(dayOfMonth, 'day of month')
  const descMonth = describePart(month, 'month', MONTHS, MONTH_MAP, 1)
  const descWeek = describePart(dayOfWeek, 'day of week', DAYS, DAY_MAP)

  const bothDaysRestricted = !isUnrestricted(dayOfMonth) && !isUnrestricted(dayOfWeek)
  const humanDesc = bothDaysRestricted
    ? `Runs ${descMinute}, ${descHour}, ${descDay} or ${descWeek} (standard cron: when both day fields are restricted, either one matching is enough), and ${descMonth}.`
    : `Runs ${descMinute}, ${descHour}, ${descDay}, ${descMonth}, and ${descWeek}.`

  // Generate next 5 scheduled timestamps starting from now
  const nextRuns: string[] = []
  let current = new Date(from.getTime() + 60000)
  current.setSeconds(0, 0)

  let maxLoop = 525600 // max 1 year check
  while (nextRuns.length < 5 && maxLoop > 0) {
    maxLoop--
    const m = current.getMinutes()
    const h = current.getHours()
    const dom = current.getDate()
    const mon = current.getMonth() + 1
    const dow = current.getDay()

    const matchMin = matchField(minute, m)
    const matchHour = matchField(hour, h)
    const matchDom = matchField(dayOfMonth, dom)
    const matchMon = matchField(month, mon, MONTH_MAP)
    const matchDow = matchField(dayOfWeek, dow, DAY_MAP)

    // Standard cron: if both day fields are restricted, either may match; otherwise only the restricted one applies
    const matchDay = bothDaysRestricted ? matchDom || matchDow : matchDom && matchDow

    if (matchMin && matchHour && matchDay && matchMon) {
      nextRuns.push(current.toUTCString())
    }

    current = new Date(current.getTime() + 60000)
  }

  return {
    isValid: true,
    description: humanDesc,
    nextRuns
  }
}

function matchField(field: string, val: number, nameMap?: Record<string, number>): boolean {
  return field.split(',').some(item => matchItem(item, val, nameMap))
}

function matchItem(item: string, val: number, nameMap?: Record<string, number>): boolean {
  const [base, stepStr] = item.split('/')
  const step = stepStr === undefined ? 1 : parseInt(stepStr, 10)
  const num = (t: string): number => (nameMap && nameMap[t] !== undefined ? nameMap[t] : parseInt(t, 10))
  // Day-of-week: 7 is also Sunday
  const eq = (a: number): boolean => a === val || (nameMap === DAY_MAP && a === 7 && val === 0)
  if (base === '*') {
    return step === 1 || val % step === 0
  }
  if (base.includes('-')) {
    const [s, e] = base.split('-').map(num)
    for (let v = s; v <= e; v += step) if (eq(v)) return true
    return false
  }
  const start = num(base)
  if (stepStr === undefined) return eq(start)
  // "n/step": from n onward by step, up to the field maximum
  const max = nameMap === DAY_MAP ? 7 : nameMap === MONTH_MAP ? 12 : 59
  for (let v = start; v <= max; v += step) if (eq(v)) return true
  return false
}

// ---------------------------------------------------------------------------
// Helpers for the interactive UI (field-by-field analysis, zone-aware runs).
// ---------------------------------------------------------------------------

export type CronZone = 'utc' | 'local'

export interface CronFieldInfo {
  /** Short heading: Minute, Hour, Day of month, Month, Day of week. */
  title: string
  /** Allowed range hint, e.g. "0-59". */
  range: string
}

export const CRON_FIELD_INFO: CronFieldInfo[] = [
  { title: 'Minute', range: '0-59' },
  { title: 'Hour', range: '0-23' },
  { title: 'Day of month', range: '1-31' },
  { title: 'Month', range: '1-12 or JAN-DEC' },
  { title: 'Day of week', range: '0-7 or SUN-SAT' },
]

export interface CronPreset {
  label: string
  cron: string
}

export const CRON_PRESETS: CronPreset[] = [
  { label: 'Every minute', cron: '* * * * *' },
  { label: 'Every 5 minutes', cron: '*/5 * * * *' },
  { label: 'Hourly', cron: '0 * * * *' },
  { label: 'Daily at midnight', cron: '0 0 * * *' },
  { label: 'Weekdays at 9:00', cron: '0 9 * * 1-5' },
  { label: 'Weekly (Sunday)', cron: '0 0 * * 0' },
  { label: 'Monthly', cron: '0 0 1 * *' },
  { label: 'Yearly', cron: '0 0 1 1 *' },
  { label: '@daily', cron: '@daily' },
  { label: '@weekly', cron: '@weekly' },
]

export interface CronAnalysis {
  /** True when the expression (or macro) is fully valid. */
  isValid: boolean
  /** The field tokens as typed (or expanded from a macro); not 5 long when the count is wrong. */
  fields: string[]
  /** One entry per field: an error message, or null when that field is fine. */
  fieldErrors: Array<string | null>
  /** Expression-level error (wrong field count); field errors are reported per field. */
  error?: string
  /** The macro that was expanded, if any (e.g. "@daily"). */
  macro?: string
}

/** Splits the input into fields and validates each one independently (same rules as parseCronExpression). */
export function analyzeCron(raw: string): CronAnalysis {
  const trimmed = raw.trim()
  const lower = trimmed.toLowerCase()
  const macro = MACROS[lower] ? lower : undefined
  const tokens = (macro ? MACROS[lower] : trimmed).split(/\s+/).filter(t => t !== '')
  const fieldErrors: Array<string | null> = tokens.map((t, i) => (i < 5 ? validateCronField(t.toLowerCase(), FIELD_SPECS[i]) : null))
  let error: string | undefined
  if (tokens.length === 0) {
    error = 'Enter a cron expression with 5 fields (minute, hour, day-of-month, month, day-of-week) or a macro like @daily.'
  } else if (tokens.length !== 5) {
    error = `Expected 5 fields (minute, hour, day-of-month, month, day-of-week) but found ${tokens.length}.`
  }
  const isValid = !error && fieldErrors.every(e => e === null)
  return { isValid, fields: tokens, fieldErrors, error, macro }
}

function valuesOf(field: string, spec: FieldSpec): number[] {
  const f = field === '?' ? '*' : field.toLowerCase()
  const nameMap = spec.names
  const hi = nameMap === DAY_MAP ? 6 : spec.max
  const out: number[] = []
  for (let v = spec.min; v <= hi; v++) if (matchField(f, v, nameMap)) out.push(v)
  return out
}

/** Short plain-English meaning of one valid field, e.g. "every minute" or "Mon, Tue, Wed". */
export function summarizeField(field: string, index: number): string {
  const spec = FIELD_SPECS[index]
  const unit = ['minute', 'hour', 'day of month', 'month', 'day of week'][index]
  const f = field.toLowerCase()
  if (f === '*' || f === '?') return `every ${unit}`
  const vals = valuesOf(f, spec)
  const total = index === 4 ? 7 : spec.max - spec.min + 1
  if (vals.length === total) return `every ${unit}`
  const show = (v: number): string =>
    index === 3 ? MONTHS[v - 1] : index === 4 ? DAYS[v] : String(v).padStart(index <= 1 ? 2 : 1, '0')
  if (vals.length === 0) return 'never'
  if (vals.length <= 7) return vals.map(show).join(', ')
  return `${vals.length} values (${show(vals[0])} to ${show(vals[vals.length - 1])})`
}

/** Normalized five fields for a valid expression (macros expanded, "?" turned into "*"), else null. */
export function normalizedFields(raw: string): string[] | null {
  const a = analyzeCron(raw)
  if (!a.isValid) return null
  return a.fields.map(f => f.toLowerCase()).map(f => (f === '?' ? '*' : f))
}

/** Number of runs on a day that matches the schedule (matched minutes x matched hours). */
export function runsPerMatchingDay(fields: string[]): number {
  const minutes = valuesOf(fields[0], FIELD_SPECS[0]).length
  const hours = valuesOf(fields[1], FIELD_SPECS[1]).length
  return minutes * hours
}

/**
 * The next `count` run times, evaluating the schedule in UTC or in the browser's local zone.
 * Skips ahead by month/day/hour when those fields cannot match, so rare schedules stay cheap.
 * Looks up to about 8 years ahead (enough to find a 29 February).
 */
export function nextCronRuns(raw: string, from: Date, count: number, zone: CronZone): Date[] {
  const f = normalizedFields(raw)
  if (!f) return []
  const [minute, hour, dayOfMonth, month, dayOfWeek] = f
  const utc = zone === 'utc'
  const both = !isUnrestricted(dayOfMonth) && !isUnrestricted(dayOfWeek)
  const make = (y: number, mo: number, d: number, h: number, mi: number): Date =>
    utc ? new Date(Date.UTC(y, mo, d, h, mi, 0, 0)) : new Date(y, mo, d, h, mi, 0, 0)

  const runs: Date[] = []
  let cur = new Date(Math.floor(from.getTime() / 60000) * 60000 + 60000)
  const limit = from.getTime() + 8 * 366 * 86_400_000
  let guard = 400_000
  while (runs.length < count && cur.getTime() <= limit && guard-- > 0) {
    const y = utc ? cur.getUTCFullYear() : cur.getFullYear()
    const mo = utc ? cur.getUTCMonth() : cur.getMonth()
    const d = utc ? cur.getUTCDate() : cur.getDate()
    const h = utc ? cur.getUTCHours() : cur.getHours()
    const mi = utc ? cur.getUTCMinutes() : cur.getMinutes()
    const dow = utc ? cur.getUTCDay() : cur.getDay()
    let next: Date | null = null
    if (!matchField(month, mo + 1, MONTH_MAP)) {
      next = make(y, mo + 1, 1, 0, 0)
    } else {
      const matchDom = matchField(dayOfMonth, d)
      const matchDow = matchField(dayOfWeek, dow, DAY_MAP)
      const dayOk = both ? matchDom || matchDow : matchDom && matchDow
      if (!dayOk) next = make(y, mo, d + 1, 0, 0)
      else if (!matchField(hour, h)) next = make(y, mo, d, h + 1, 0)
      else if (!matchField(minute, mi)) next = new Date(cur.getTime() + 60000)
    }
    if (next) {
      cur = next.getTime() > cur.getTime() ? next : new Date(cur.getTime() + 60000)
      continue
    }
    runs.push(cur)
    cur = new Date(cur.getTime() + 60000)
  }
  return runs
}

export interface FormattedRun {
  weekday: string
  date: string
  time: string
}

const pad2 = (n: number): string => String(n).padStart(2, '0')

/** Deterministic (locale independent) weekday / YYYY-MM-DD / HH:mm for a run in the given zone. */
export function formatCronRun(d: Date, zone: CronZone): FormattedRun {
  const utc = zone === 'utc'
  const y = utc ? d.getUTCFullYear() : d.getFullYear()
  const mo = (utc ? d.getUTCMonth() : d.getMonth()) + 1
  const day = utc ? d.getUTCDate() : d.getDate()
  const h = utc ? d.getUTCHours() : d.getHours()
  const mi = utc ? d.getUTCMinutes() : d.getMinutes()
  const dow = utc ? d.getUTCDay() : d.getDay()
  return { weekday: DAYS[dow], date: `${y}-${pad2(mo)}-${pad2(day)}`, time: `${pad2(h)}:${pad2(mi)}` }
}

/** Compact future offset: "in 3 min", "in 2 h 5 min", "in 4 d". */
export function relativeIn(targetMs: number, nowMs: number): string {
  const mins = Math.max(0, Math.round((targetMs - nowMs) / 60000))
  if (mins < 1) return 'in under a minute'
  if (mins < 60) return `in ${mins} min`
  const hours = Math.floor(mins / 60)
  if (hours < 24) {
    const rest = mins % 60
    return rest ? `in ${hours} h ${rest} min` : `in ${hours} h`
  }
  const days = Math.floor(hours / 24)
  if (days < 60) return `in ${days} d`
  return `in ${Math.round(days / 30)} mo`
}
