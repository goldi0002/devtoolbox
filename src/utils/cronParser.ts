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

interface FieldSpec {
  label: string
  min: number
  max: number
  names?: Record<string, number>
  allowQuestion?: boolean
}

const FIELD_SPECS: FieldSpec[] = [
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
