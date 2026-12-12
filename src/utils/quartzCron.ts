/**
 * Quartz cron expressions (Quartz.NET and Java Quartz): parse, validate,
 * describe in plain English and list the next run times. Pure functions.
 *
 *   second minute hour day-of-month month day-of-week [year]
 *
 * Differences from Unix cron handled here: a leading seconds field, an
 * optional year field, day-of-week numbered 1-7 with 1 = Sunday, `?` in exactly
 * one of the two day fields, and the L, W, LW, L-n, nL and n#k day specials.
 */

export type QuartzZone = 'utc' | 'local'

export interface QuartzFieldSpec {
  title: string
  min: number
  max: number
  names?: readonly string[]
}

export const MONTH_NAMES = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'] as const
/** Index 0 = SUN. In Quartz, SUN is 1 and SAT is 7. */
export const DAY_NAMES = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] as const
const DAY_LABELS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MONTH_LABELS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export const QUARTZ_FIELDS: readonly QuartzFieldSpec[] = [
  { title: 'Seconds', min: 0, max: 59 },
  { title: 'Minutes', min: 0, max: 59 },
  { title: 'Hours', min: 0, max: 23 },
  { title: 'Day of month', min: 1, max: 31 },
  { title: 'Month', min: 1, max: 12, names: MONTH_NAMES },
  { title: 'Day of week', min: 1, max: 7, names: DAY_NAMES },
  { title: 'Year', min: 1970, max: 2099 },
]

export type DaySpecial =
  | { type: 'last'; offset: number } // L, L-n (day of month)
  | { type: 'lastWeekday' } // LW (day of month)
  | { type: 'nearestWeekday'; day: number } // nW (day of month)
  | { type: 'lastOfWeekday'; dow: number } // nL (day of week)
  | { type: 'nth'; dow: number; n: number } // n#k (day of week)

export interface QuartzField {
  text: string
  /** `*` (or `?`): every value. */
  any: boolean
  question: boolean
  values: number[]
  special?: DaySpecial
}

export interface QuartzParseResult {
  ok: boolean
  /** One entry per field present; null where that field is valid. */
  fieldErrors: (string | null)[]
  error?: string
  fields?: QuartzField[]
}

const STEP_RE = /^(.+)\/(\d+)$/

function parseValue(token: string, spec: QuartzFieldSpec): number | null {
  const upper = token.toUpperCase()
  if (spec.names) {
    const i = spec.names.indexOf(upper as never)
    if (i !== -1) return i + spec.min
  }
  if (!/^\d+$/.test(token)) return null
  const n = Number(token)
  return n >= spec.min && n <= spec.max ? n : null
}

function nameHint(spec: QuartzFieldSpec): string {
  const range = `${spec.min}-${spec.max}`
  return spec.names ? `${range} or ${spec.names[0]}-${spec.names[spec.names.length - 1]}` : range
}

/**
 * Expands a list such as `1-5,10/15,MON-FRI` into the sorted values it covers.
 * Ranges may wrap (`22-2` in hours, `FRI-MON` in days), as Quartz allows.
 * Returns an error message instead when the list is invalid.
 */
export function expandList(text: string, spec: QuartzFieldSpec): number[] | string {
  const out = new Set<number>()
  for (const part of text.split(',')) {
    if (part === '') return 'Empty item in the list (two commas in a row?)'
    let base = part
    let step = 1
    const stepMatch = part.match(STEP_RE)
    if (stepMatch) {
      base = stepMatch[1]
      step = Number(stepMatch[2])
      if (step < 1) return `Step must be at least 1 in "${part}"`
      if (step > spec.max - spec.min + 1) return `Step ${step} is larger than the field range (${spec.min}-${spec.max})`
    }
    let start: number
    let end: number
    if (base === '*') {
      start = spec.min
      end = spec.max
    } else if (base.includes('-')) {
      const [a, b, extra] = base.split('-')
      if (extra !== undefined) return `"${part}" is not a valid range`
      const va = parseValue(a, spec)
      const vb = parseValue(b, spec)
      if (va === null || vb === null) return `"${part}" is outside ${nameHint(spec)}`
      start = va
      end = vb
    } else {
      const v = parseValue(base, spec)
      if (v === null) return `"${base}" is not a valid value (${nameHint(spec)})`
      start = v
      // `a/n` means from a to the end of the range in steps of n.
      end = stepMatch ? spec.max : v
    }
    const size = spec.max - spec.min + 1
    const span = end >= start ? end - start : end - start + size
    for (let i = 0; i <= span; i += step) {
      out.add(((start - spec.min + i) % size) + spec.min)
    }
  }
  return [...out].sort((a, b) => a - b)
}

function parseDomSpecial(text: string): DaySpecial | string | null {
  const t = text.toUpperCase()
  if (t === 'L') return { type: 'last', offset: 0 }
  if (t === 'LW') return { type: 'lastWeekday' }
  const lOffset = t.match(/^L-(\d+)$/)
  if (lOffset) {
    const offset = Number(lOffset[1])
    return offset >= 1 && offset <= 30 ? { type: 'last', offset } : 'L-n offset must be between 1 and 30'
  }
  const w = t.match(/^(\d+)W$/)
  if (w) {
    const day = Number(w[1])
    return day >= 1 && day <= 31 ? { type: 'nearestWeekday', day } : 'nW day must be between 1 and 31'
  }
  if (/[LW]/.test(t)) return `"${text}" is not valid: use L, L-n, LW or nW (for example 15W) on its own`
  return null
}

function parseDowSpecial(text: string): DaySpecial | string | null {
  const t = text.toUpperCase()
  const dowValue = (s: string) => parseValue(s, QUARTZ_FIELDS[5])
  if (t === 'L') return null // plain L in day of week means 7 (Saturday); handled as a value
  const last = t.match(/^([A-Z]{3}|\d)L$/)
  if (last) {
    const dow = dowValue(last[1])
    return dow === null ? `"${last[1]}" is not a day of week (1-7 or SUN-SAT)` : { type: 'lastOfWeekday', dow }
  }
  const nth = t.match(/^([A-Z]{3}|\d)#(\d+)$/)
  if (nth) {
    const dow = dowValue(nth[1])
    const n = Number(nth[2])
    if (dow === null) return `"${nth[1]}" is not a day of week (1-7 or SUN-SAT)`
    if (n < 1 || n > 5) return 'The number after # must be between 1 and 5'
    return { type: 'nth', dow, n }
  }
  if (t.includes('#') || /\dL|L\d/.test(t)) return `"${text}" is not valid: use nL (last weekday n of the month) or n#k (k-th weekday n)`
  return null
}

function parseField(text: string, index: number): QuartzField | string {
  const spec = QUARTZ_FIELDS[index]
  if (text === '?') {
    if (index !== 3 && index !== 5) return '"?" is only allowed in day of month or day of week'
    return { text, any: true, question: true, values: [] }
  }
  if (index === 3) {
    const special = parseDomSpecial(text)
    if (typeof special === 'string') return special
    if (special) return { text, any: false, question: false, values: [], special }
  }
  if (index === 5) {
    const special = parseDowSpecial(text)
    if (typeof special === 'string') return special
    if (special) return { text, any: false, question: false, values: [], special }
    if (text.toUpperCase() === 'L') return { text, any: false, question: false, values: [7] }
  }
  const values = expandList(text, spec)
  if (typeof values === 'string') return values
  return { text, any: text === '*', question: false, values }
}

export function parseQuartz(raw: string): QuartzParseResult {
  const parts = raw.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return { ok: false, fieldErrors: [], error: 'Enter a Quartz cron expression' }
  if (parts.length < 6 || parts.length > 7) {
    const hint = parts.length === 5 ? ' This looks like a Unix cron expression: Quartz adds a seconds field in front.' : ''
    return {
      ok: false,
      fieldErrors: parts.map(() => null),
      error: `Quartz expressions have 6 or 7 fields (seconds to day of week, plus an optional year); found ${parts.length}.${hint}`,
    }
  }
  const fieldErrors: (string | null)[] = []
  const fields: QuartzField[] = []
  parts.forEach((p, i) => {
    const f = parseField(p, i)
    if (typeof f === 'string') fieldErrors.push(f)
    else {
      fieldErrors.push(null)
      fields.push(f)
    }
  })
  if (fieldErrors.some(Boolean)) return { ok: false, fieldErrors }

  const dom = fields[3]
  const dow = fields[5]
  if (dom.question && dow.question) {
    return { ok: false, fieldErrors, error: 'Only one of day of month and day of week can be "?"; give the other a value or *' }
  }
  if (!dom.question && !dow.question) {
    return {
      ok: false,
      fieldErrors,
      error: 'Quartz needs "?" in either day of month or day of week (for example 0 0 12 ? * MON or 0 0 12 1 * ?)',
    }
  }
  return { ok: true, fieldErrors, fields }
}

// ── Next runs ───────────────────────────────────────────────────────────────

const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate()
/** Quartz day of week (1 = Sunday) for a UTC calendar date. */
const quartzDow = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 1

function domMatches(f: QuartzField, y: number, m: number, d: number): boolean {
  if (f.question || f.any) return true
  const dim = daysInMonth(y, m)
  const s = f.special
  if (!s) return f.values.includes(d)
  if (s.type === 'last') return d === dim - s.offset
  if (s.type === 'lastWeekday') {
    let last = dim
    const dow = quartzDow(y, m, last)
    if (dow === 7) last -= 1
    if (dow === 1) last -= 2
    return d === last
  }
  if (s.type === 'nearestWeekday') {
    if (s.day > dim) return false
    let target = s.day
    const dow = quartzDow(y, m, target)
    // Never crosses into another month: the 1st on a Saturday moves to Monday the 3rd.
    if (dow === 7) target = target === 1 ? 3 : target - 1
    else if (dow === 1) target = target === dim ? target - 2 : target + 1
    return d === target
  }
  return false
}

function dowMatches(f: QuartzField, y: number, m: number, d: number): boolean {
  if (f.question || f.any) return true
  const dow = quartzDow(y, m, d)
  const s = f.special
  if (!s) return f.values.includes(dow)
  if (s.type === 'lastOfWeekday') return dow === s.dow && d + 7 > daysInMonth(y, m)
  if (s.type === 'nth') return dow === s.dow && Math.ceil(d / 7) === s.n
  return false
}

/**
 * The next `count` times the expression fires after `from`, in UTC or the
 * browser's local time. Stops at the end of 2099, the last year Quartz allows.
 */
export function nextQuartzRuns(raw: string, from: Date, count: number, zone: QuartzZone): Date[] {
  const parsed = parseQuartz(raw)
  if (!parsed.ok || !parsed.fields) return []
  const [sec, min, hour, dom, month, dow, year] = parsed.fields
  const utc = zone === 'utc'
  const make = (y: number, mo: number, d: number, h: number, mi: number, s: number) =>
    utc ? new Date(Date.UTC(y, mo - 1, d, h, mi, s)) : new Date(y, mo - 1, d, h, mi, s)

  const startY = utc ? from.getUTCFullYear() : from.getFullYear()
  const startM = utc ? from.getUTCMonth() : from.getMonth()
  const startD = utc ? from.getUTCDate() : from.getDate()
  const cursor = new Date(Date.UTC(startY, startM, startD))
  const runs: Date[] = []
  const fromMs = from.getTime()

  while (runs.length < count) {
    const y = cursor.getUTCFullYear()
    if (y > 2099) break
    const mo = cursor.getUTCMonth() + 1
    const d = cursor.getUTCDate()
    if (
      (!year || year.values.includes(y)) &&
      month.values.includes(mo) &&
      domMatches(dom, y, mo, d) &&
      dowMatches(dow, y, mo, d)
    ) {
      outer: for (const h of hour.values) {
        for (const mi of min.values) {
          for (const s of sec.values) {
            const t = make(y, mo, d, h, mi, s)
            if (t.getTime() <= fromMs) continue
            if (runs.length && t.getTime() <= runs[runs.length - 1].getTime()) continue
            runs.push(t)
            if (runs.length >= count) break outer
          }
        }
      }
    }
    if (year && y > year.values[year.values.length - 1]) break
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }
  return runs
}

// ── Plain-English description ───────────────────────────────────────────────

const pad = (n: number) => String(n).padStart(2, '0')
const ordinal = (n: number) => {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`
}

function joinList(items: string[]): string {
  if (items.length <= 1) return items.join('')
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`
}

interface PhraseWords {
  unit: string
  plural: string
  label: (n: number) => string
  /** Phrase for single values, e.g. n => `at second ${n}`. */
  at: (labels: string[]) => string
  range: (a: string, b: string) => string
  start: (label: string) => string
}

/** Describes a field's list text, keeping steps and ranges readable instead of listing every value. */
function describeField(text: string, spec: QuartzFieldSpec, w: PhraseWords): string {
  const singles: string[] = []
  const phrases: string[] = []
  for (const part of text.split(',')) {
    const stepMatch = part.match(STEP_RE)
    const value = (v: string) => w.label(parseValue(v, spec) ?? spec.min)
    if (stepMatch && stepMatch[1] !== '*' && (spec === QUARTZ_FIELDS[3] || spec === QUARTZ_FIELDS[4] || spec === QUARTZ_FIELDS[5])) {
      // Day and month steps read better as the actual values (MON-FRI/2 -> Monday, Wednesday and Friday).
      const values = expandList(part, spec)
      if (typeof values !== 'string') singles.push(...values.map(w.label))
    } else if (stepMatch) {
      const [, base, stepText] = stepMatch
      const step = Number(stepText)
      const every = step === 1 ? `every ${w.unit}` : `every ${step} ${w.plural}`
      if (base === '*') phrases.push(every)
      else if (base.includes('-')) {
        const [a, b] = base.split('-')
        phrases.push(`${every}, ${w.range(value(a), value(b))}`)
      } else phrases.push(parseValue(base, spec) === spec.min ? every : `${every} ${w.start(value(base))}`)
    } else if (part.includes('-')) {
      const [a, b] = part.split('-')
      phrases.push(w.range(value(a), value(b)))
    } else {
      singles.push(value(part))
    }
  }
  if (singles.length) phrases.unshift(w.at(singles))
  return joinList(phrases)
}

const SECOND_WORDS: PhraseWords = {
  unit: 'second', plural: 'seconds', label: String,
  at: l => `at second${l.length > 1 ? 's' : ''} ${joinList(l)}`,
  range: (a, b) => `seconds ${a} through ${b}`,
  start: l => `starting at second ${l}`,
}
const MINUTE_WORDS: PhraseWords = {
  unit: 'minute', plural: 'minutes', label: String,
  at: l => `at minute${l.length > 1 ? 's' : ''} ${joinList(l)}`,
  range: (a, b) => `minutes ${a} through ${b}`,
  start: l => `starting at minute ${l}`,
}
const HOUR_WORDS: PhraseWords = {
  unit: 'hour', plural: 'hours', label: n => `${pad(n)}:00`,
  at: l => `during the ${joinList(l)} hour${l.length > 1 ? 's' : ''}`,
  range: (a, b) => `between ${a} and ${b.replace(':00', ':59')}`,
  start: l => `starting at ${l}`,
}
const DOM_WORDS: PhraseWords = {
  unit: 'day', plural: 'days', label: String,
  at: l => `on day${l.length > 1 ? 's' : ''} ${joinList(l)} of the month`,
  range: (a, b) => `on days ${a} through ${b} of the month`,
  start: l => `starting on day ${l} of the month`,
}
const DOW_WORDS: PhraseWords = {
  unit: 'day', plural: 'days', label: n => DAY_LABELS[n - 1],
  at: l => `on ${joinList(l)}`,
  range: (a, b) => `on ${a} through ${b}`,
  start: l => `starting on ${l}`,
}
const MONTH_WORDS: PhraseWords = {
  unit: 'month', plural: 'months', label: n => MONTH_LABELS[n - 1],
  at: l => `in ${joinList(l)}`,
  range: (a, b) => `in ${a} through ${b}`,
  start: l => `starting in ${l}`,
}
const YEAR_WORDS: PhraseWords = {
  unit: 'year', plural: 'years', label: String,
  at: l => `in ${joinList(l)}`,
  range: (a, b) => `in ${a} through ${b}`,
  start: l => `starting in ${l}`,
}

const capitalize = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

function describeTime(sec: QuartzField, min: QuartzField, hour: QuartzField): string {
  const single = (f: QuartzField) => !f.any && f.values.length === 1 && /^\w+$/.test(f.text)
  if (single(sec) && single(min) && single(hour)) {
    return `At ${pad(hour.values[0])}:${pad(min.values[0])}:${pad(sec.values[0])}`
  }
  const parts: string[] = []
  if (single(sec) && single(min)) {
    const hourList = !hour.any && /^\d+(,\d+)*$/.test(hour.text)
    if (hourList) {
      return `At ${joinList(hour.values.map(h => `${pad(h)}:${pad(min.values[0])}:${pad(sec.values[0])}`))}`
    }
    parts.push(sec.values[0] === 0 ? `At minute ${min.values[0]}` : `At minute ${min.values[0]}, second ${sec.values[0]}`)
  } else {
    parts.push(capitalize(sec.any ? 'every second' : describeField(sec.text, QUARTZ_FIELDS[0], SECOND_WORDS)))
    parts.push(min.any ? 'every minute' : describeField(min.text, QUARTZ_FIELDS[1], MINUTE_WORDS))
  }
  parts.push(hour.any ? 'every hour' : describeField(hour.text, QUARTZ_FIELDS[2], HOUR_WORDS))
  return parts.join(', ')
}

function describeDays(dom: QuartzField, dow: QuartzField): string {
  const ds = dom.special
  if (ds) {
    if (ds.type === 'last') return ds.offset === 0 ? 'on the last day of the month' : `${ds.offset} day${ds.offset === 1 ? '' : 's'} before the last day of the month`
    if (ds.type === 'lastWeekday') return 'on the last weekday (Monday to Friday) of the month'
    if (ds.type === 'nearestWeekday') return `on the weekday nearest day ${ds.day} of the month`
  }
  const ws = dow.special
  if (ws) {
    if (ws.type === 'lastOfWeekday') return `on the last ${DAY_LABELS[ws.dow - 1]} of the month`
    if (ws.type === 'nth') return `on the ${ordinal(ws.n)} ${DAY_LABELS[ws.dow - 1]} of the month`
  }
  if (!dom.question && !dom.any) return describeField(dom.text, QUARTZ_FIELDS[3], DOM_WORDS)
  if (!dow.question && !dow.any) {
    if (dow.text.toUpperCase() === 'L') return 'on Saturday'
    return describeField(dow.text, QUARTZ_FIELDS[5], DOW_WORDS)
  }
  return 'every day'
}

export function describeQuartz(raw: string): string {
  const parsed = parseQuartz(raw)
  if (!parsed.ok || !parsed.fields) return ''
  const [sec, min, hour, dom, month, dow, year] = parsed.fields
  const pieces = [describeTime(sec, min, hour), describeDays(dom, dow)]
  if (!month.any) pieces.push(describeField(month.text, QUARTZ_FIELDS[4], MONTH_WORDS))
  if (year && !year.any) pieces.push(describeField(year.text, QUARTZ_FIELDS[6], YEAR_WORDS))
  return `${pieces.join(', ')}.`
}

export interface QuartzPreset {
  label: string
  expression: string
}

export const QUARTZ_PRESETS: readonly QuartzPreset[] = [
  { label: 'Every 30 seconds', expression: '0/30 * * * * ?' },
  { label: 'Every 5 minutes', expression: '0 0/5 * * * ?' },
  { label: 'Daily at 12:00', expression: '0 0 12 * * ?' },
  { label: 'Weekdays at 09:30', expression: '0 30 9 ? * MON-FRI' },
  { label: 'Last day of month 18:00', expression: '0 0 18 L * ?' },
  { label: 'Last weekday of month', expression: '0 0 9 LW * ?' },
  { label: 'Third Friday 10:15', expression: '0 15 10 ? * 6#3' },
  { label: 'Last Friday of month', expression: '0 0 17 ? * 6L' },
]
