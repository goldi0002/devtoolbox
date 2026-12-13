import { describe, expect, it } from 'vitest'
import { detectDialect, quartzToUnix, unixToQuartz } from '../utils/cronConvert'
import { nextQuartzRuns } from '../utils/quartzCron'
import { nextCronRuns } from '../utils/cronParser'
import { CRON_UNIX_QUARTZ_CONVERTER_META } from '../tools/meta/cron-unix-quartz-converter'

const from = new Date(Date.UTC(2026, 0, 1, 0, 0, 0))
const times = (dates: Date[]) => dates.map(d => d.getTime())

/** Runs of all Quartz expressions together, deduplicated and sorted. */
function quartzRuns(expressions: string[], count: number) {
  const all = expressions.flatMap(e => times(nextQuartzRuns(e, from, count, 'utc')))
  return [...new Set(all)].sort((a, b) => a - b).slice(0, count)
}

describe('unixToQuartz', () => {
  it.each([
    ['30 9 * * 1-5', ['0 30 9 ? * MON-FRI']],
    ['*/15 * * * *', ['0 */15 * * * ?']],
    ['@daily', ['0 0 0 * * ?']],
    ['0 0 1 * 1', ['0 0 0 1 * ?', '0 0 0 ? * MON']],
    ['0 12 * * 0', ['0 0 12 ? * SUN']],
    ['0 12 * * 7', ['0 0 12 ? * SUN']],
    ['0 8 * * 6,0', ['0 0 8 ? * SUN,SAT']],
    ['5 4 1,15 * *', ['0 5 4 1,15 * ?']],
  ])('%s -> %j', (unix, expected) => {
    const r = unixToQuartz(unix)
    expect(r.ok).toBe(true)
    expect(r.expressions).toEqual(expected)
  })

  it.each(['30 9 * * 1-5', '*/15 * * * *', '0 0 1 * 1', '0 8 * * 6,0', '5 4 1,15 * *', '0 0 * * 0', '2-59/5 * * * *', '0 9-17/2 * JAN,JUL *'])(
    '%s fires at the same times after conversion',
    unix => {
      const r = unixToQuartz(unix)
      expect(quartzRuns(r.expressions, 25)).toEqual(times(nextCronRuns(unix, from, 25, 'utc')))
    },
  )

  it('reports invalid input', () => {
    expect(unixToQuartz('61 * * * *').ok).toBe(false)
    expect(unixToQuartz('* * *').ok).toBe(false)
  })
})

describe('quartzToUnix', () => {
  it.each([
    ['0 0 12 * * ?', '0 12 * * *'],
    ['0 2/5 * * * ?', '2-59/5 * * * *'],
    ['0 0/15 * * * ?', '*/15 * * * *'],
    ['0 30 9 ? * MON-FRI', '30 9 * * MON-FRI'],
    ['0 0 12 ? * 1', '0 12 * * SUN'],
    ['0 0 12 * * ? *', '0 12 * * *'],
  ])('%s -> %s', (quartz, unix) => {
    const r = quartzToUnix(quartz)
    expect(r.ok).toBe(true)
    expect(r.expressions).toEqual([unix])
    expect(times(nextCronRuns(unix, from, 20, 'utc'))).toEqual(quartzRuns([quartz], 20))
  })

  it('notes a non-zero second', () => {
    const r = quartzToUnix('15 0 6 ? * MON')
    expect(r.expressions).toEqual(['0 6 * * MON'])
    expect(r.notes.join(' ')).toMatch(/second 15/)
  })

  it.each(['0 0 18 L * ?', '0 0 9 15W * ?', '0 0 12 ? * 6#3', '0 0 12 ? * 6L', '0 0 12 * * ? 2027', '0/30 * * * * ?'])('%s cannot be converted', quartz => {
    const r = quartzToUnix(quartz)
    expect(r.ok).toBe(false)
    expect(r.error).toBeTruthy()
  })
})

describe('detectDialect', () => {
  it('uses the field count', () => {
    expect(detectDialect('* * * * *')).toBe('unix')
    expect(detectDialect('@hourly')).toBe('unix')
    expect(detectDialect('0 * * * * ?')).toBe('quartz')
    expect(detectDialect('0 * * * * ? 2027')).toBe('quartz')
    expect(detectDialect('* *')).toBeNull()
  })
})

describe('tool page content', () => {
  const guide = CRON_UNIX_QUARTZ_CONVERTER_META.guide!
  it('the example is what the converter produces', () => {
    expect(unixToQuartz(guide.example!.input).expressions).toEqual([guide.example!.output])
  })
  it('the table rows are what the converter produces', () => {
    for (const [unix, quartz] of guide.sections![0].table!.rows) {
      expect(unixToQuartz(unix).expressions, unix).toEqual([quartz])
    }
  })
})
