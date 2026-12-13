/**
 * Converts schedules between Unix cron (5 fields) and Quartz cron (6-7 fields).
 * Pure functions, used by the Cron Unix ⇄ Quartz Converter.
 */
import { analyzeCron } from './cronParser'
import { DAY_NAMES, QUARTZ_FIELDS, expandList, parseQuartz, type QuartzFieldSpec } from './quartzCron'

export interface ConvertResult {
  ok: boolean
  /** Usually one expression; two when a Unix schedule restricts both day fields. */
  expressions: string[]
  notes: string[]
  error?: string
}

const UNIX_DOW: QuartzFieldSpec = { title: 'Day of week', min: 0, max: 7, names: DAY_NAMES }

/** Writes a set of weekdays (0 = Sunday) with names, merging runs into ranges: MON-FRI, SUN,SAT. */
function weekdaysToNames(days: number[]): string {
  const set = [...new Set(days)].sort((a, b) => a - b)
  if (set.length === 7) return '*'
  const parts: string[] = []
  for (let i = 0; i < set.length; i++) {
    let j = i
    while (j + 1 < set.length && set[j + 1] === set[j] + 1) j++
    parts.push(j - i >= 2 ? `${DAY_NAMES[set[i]]}-${DAY_NAMES[set[j]]}` : set.slice(i, j + 1).map(d => DAY_NAMES[d]).join(','))
    i = j
  }
  return parts.join(',')
}

/** Quartz reads `5/15` as "from 5 in steps of 15"; Unix cron needs `*\/15` or the range written out. */
function stepStartToRange(text: string, min: number, max: number): string {
  return text
    .split(',')
    .map(part => {
      const m = part.match(/^(\d+)\/(\d+)$/)
      if (!m) return part
      return Number(m[1]) === min ? `*/${m[2]}` : `${m[1]}-${max}/${m[2]}`
    })
    .join(',')
}

const isAny = (f: string) => f === '*' || f === '?'

export function unixToQuartz(input: string): ConvertResult {
  const analysis = analyzeCron(input)
  if (!analysis.isValid) {
    const fieldError = analysis.fieldErrors.find(Boolean)
    return { ok: false, expressions: [], notes: [], error: analysis.error ?? fieldError ?? 'Invalid Unix cron expression' }
  }
  const [minute, hour, dom, month, dowText] = analysis.fields
  const notes: string[] = ['Quartz adds a seconds field at the start; it is set to 0, so the job still runs once per matching minute.']
  if (analysis.macro) notes.unshift(`${analysis.macro} is ${analysis.fields.join(' ')} in five-field form.`)

  let dow = '?'
  if (!isAny(dowText)) {
    const days = expandList(dowText, UNIX_DOW)
    if (typeof days === 'string') return { ok: false, expressions: [], notes: [], error: days }
    dow = weekdaysToNames(days.map(d => d % 7))
    notes.push('Day of week is written with names: Unix numbers Sunday as 0 (or 7), Quartz as 1, so names avoid an off-by-one mistake.')
  }

  const head = `0 ${minute} ${hour}`
  if (!isAny(dom) && dow !== '?' && dow !== '*') {
    return {
      ok: true,
      expressions: [`${head} ${dom} ${month} ?`, `${head} ? ${month} ${dow}`],
      notes: [
        ...notes,
        'Unix cron runs this job when either the day of month or the day of week matches. Quartz cannot combine both in one expression, so the schedule needs two triggers: one for the dates and one for the weekdays.',
      ],
    }
  }
  if (!isAny(dom)) return { ok: true, expressions: [`${head} ${dom} ${month} ?`], notes: [...notes, 'Day of week becomes ? because Quartz needs ? in one of the two day fields.'] }
  if (dow !== '?' && dow !== '*') return { ok: true, expressions: [`${head} ? ${month} ${dow}`], notes: [...notes, 'Day of month becomes ? because Quartz needs ? in one of the two day fields.'] }
  return { ok: true, expressions: [`${head} * ${month} ?`], notes: [...notes, 'Day of week becomes ? because Quartz needs ? in one of the two day fields.'] }
}

export function quartzToUnix(input: string): ConvertResult {
  const parsed = parseQuartz(input)
  if (!parsed.ok || !parsed.fields) {
    return { ok: false, expressions: [], notes: [], error: parsed.error ?? parsed.fieldErrors.find(Boolean) ?? 'Invalid Quartz expression' }
  }
  const [sec, min, hour, dom, month, dow, year] = parsed.fields
  const notes: string[] = []

  if (year && !year.any) {
    return { ok: false, expressions: [], notes: [], error: `Unix cron has no year field, so "${year.text}" cannot be converted. Remove the year (or use *) and limit the dates in your job instead.` }
  }
  if (sec.values.length > 1) {
    return { ok: false, expressions: [], notes: [], error: `The seconds field "${sec.text}" fires more than once a minute; Unix cron runs at most once per minute.` }
  }
  if (sec.values[0] !== 0) notes.push(`Unix cron has no seconds field: the job will run at second 0 instead of second ${sec.values[0]}.`)
  if (dom.special) {
    return { ok: false, expressions: [], notes: [], error: `"${dom.text}" (last day / nearest weekday) is a Quartz extension that standard Unix cron does not support.` }
  }
  if (dow.special || dow.text.toUpperCase() === 'L') {
    return { ok: false, expressions: [], notes: [], error: `"${dow.text}" (last or n-th weekday of the month) is a Quartz extension that standard Unix cron does not support.` }
  }

  const minute = stepStartToRange(min.text, 0, 59)
  const hourText = stepStartToRange(hour.text, 0, 23)
  const domText = dom.question ? '*' : stepStartToRange(dom.text, 1, 31)
  const monthText = stepStartToRange(month.text, 1, 12)
  let dowText = '*'
  if (!dow.question && !dow.any) {
    dowText = weekdaysToNames(dow.values.map(d => d - 1))
    notes.push('Day of week is written with names: Quartz numbers Sunday as 1, Unix cron as 0, so names avoid an off-by-one mistake.')
  }
  if (dom.question || dow.question) notes.push('The "?" day field becomes * in Unix cron.')
  if (year && year.any) notes.push('The year field (*) is dropped: Unix cron has no year.')
  return { ok: true, expressions: [`${minute} ${hourText} ${domText} ${monthText} ${dowText}`], notes }
}

export type CronDialect = 'unix' | 'quartz'

/** Guesses the dialect from the field count: 5 fields or a macro is Unix, 6-7 is Quartz. */
export function detectDialect(input: string): CronDialect | null {
  const t = input.trim()
  if (t.startsWith('@')) return 'unix'
  const n = t.split(/\s+/).filter(Boolean).length
  if (n === 5) return 'unix'
  if (n === 6 || n === 7) return 'quartz'
  return null
}

export { QUARTZ_FIELDS }
