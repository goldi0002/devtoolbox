import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import {
  analyzeCron,
  formatCronRun,
  nextCronRuns,
  relativeIn,
  runsPerMatchingDay,
  summarizeField,
} from '../utils/cronParser'
import CronParser from '../components/tools/data-tools/CronParser'

const utc = (y: number, mo: number, d: number, h = 0, mi = 0) => new Date(Date.UTC(y, mo - 1, d, h, mi))

describe('analyzeCron', () => {
  it('reports per-field errors and keeps valid fields clean', () => {
    const a = analyzeCron('61 25 * * *')
    expect(a.isValid).toBe(false)
    expect(a.fieldErrors[0]).toBe('Invalid minute value "61": must be between 0 and 59.')
    expect(a.fieldErrors[1]).toBe('Invalid hour value "25": must be between 0 and 23.')
    expect(a.fieldErrors.slice(2)).toEqual([null, null, null])
  })

  it('reports the field count without hiding the typed fields', () => {
    const a = analyzeCron('* * *')
    expect(a.isValid).toBe(false)
    expect(a.fields).toEqual(['*', '*', '*'])
    expect(a.error).toContain('found 3')
  })

  it('expands macros and rejects L/W/#', () => {
    expect(analyzeCron('@daily')).toMatchObject({ isValid: true, macro: '@daily', fields: ['0', '0', '*', '*', '*'] })
    expect(analyzeCron('0 0 L * *').fieldErrors[2]).toContain('not supported')
    expect(analyzeCron('').isValid).toBe(false)
  })
})

describe('summarizeField / runsPerMatchingDay', () => {
  it('summarizes fields', () => {
    expect(summarizeField('*', 0)).toBe('every minute')
    expect(summarizeField('*/15', 0)).toBe('00, 15, 30, 45')
    expect(summarizeField('1-5', 4)).toBe('Mon, Tue, Wed, Thu, Fri')
    expect(summarizeField('jan,mar', 3)).toBe('Jan, Mar')
    expect(summarizeField('0-7', 4)).toBe('every day of week')
  })

  it('counts runs per matching day', () => {
    expect(runsPerMatchingDay(['*', '*', '*', '*', '*'])).toBe(1440)
    expect(runsPerMatchingDay(['0', '9', '*', '*', '1-5'])).toBe(1)
    expect(runsPerMatchingDay(['*/15', '9-17', '*', '*', '*'])).toBe(36)
  })
})

describe('nextCronRuns', () => {
  const from = utc(2026, 1, 1, 0, 0) // Thu

  it('returns nothing for invalid input', () => {
    expect(nextCronRuns('61 * * * *', from, 5, 'utc')).toEqual([])
  })

  it('lists weekday 09:00 runs in UTC', () => {
    const runs = nextCronRuns('0 9 * * 1-5', from, 4, 'utc')
    expect(runs.map(r => r.toISOString())).toEqual([
      '2026-01-01T09:00:00.000Z',
      '2026-01-02T09:00:00.000Z',
      '2026-01-05T09:00:00.000Z',
      '2026-01-06T09:00:00.000Z',
    ])
  })

  it('never returns the reference minute itself', () => {
    expect(nextCronRuns('0 0 * * *', from, 1, 'utc')[0].toISOString()).toBe('2026-01-02T00:00:00.000Z')
  })

  it('applies the either-or rule when both day fields are restricted', () => {
    const runs = nextCronRuns('0 0 13 * 5', from, 5, 'utc').map(r => r.toISOString().slice(0, 10))
    expect(runs).toEqual(['2026-01-02', '2026-01-09', '2026-01-13', '2026-01-16', '2026-01-23'])
  })

  it('applies only day-of-month when day-of-week is *', () => {
    const runs = nextCronRuns('0 0 13 * *', from, 3, 'utc').map(r => r.toISOString().slice(0, 10))
    expect(runs).toEqual(['2026-01-13', '2026-02-13', '2026-03-13'])
  })

  it('finds a 29 February and handles never-matching dates', () => {
    expect(nextCronRuns('0 0 29 2 *', from, 1, 'utc')[0].toISOString()).toBe('2028-02-29T00:00:00.000Z')
    expect(nextCronRuns('0 0 31 2 *', from, 1, 'utc')).toEqual([])
  })

  it('treats 7 as Sunday and supports macros and names', () => {
    expect(nextCronRuns('0 0 * * 7', from, 1, 'utc')[0].toISOString()).toBe('2026-01-04T00:00:00.000Z')
    expect(nextCronRuns('@weekly', from, 1, 'utc')[0].toISOString()).toBe('2026-01-04T00:00:00.000Z')
    expect(nextCronRuns('0 12 1 jun mon', from, 1, 'utc')[0].toISOString()).toBe('2026-06-01T12:00:00.000Z')
  })

  it('evaluates local time in the local zone', () => {
    const localFrom = new Date(2026, 0, 1, 0, 0)
    const runs = nextCronRuns('30 8 * * *', localFrom, 2, 'local')
    expect(runs.map(r => [r.getHours(), r.getMinutes(), r.getDate()])).toEqual([
      [8, 30, 1],
      [8, 30, 2],
    ])
  })

  it('returns the requested count of runs for every-minute schedules', () => {
    expect(nextCronRuns('* * * * *', from, 10, 'utc')).toHaveLength(10)
  })
})

describe('formatCronRun / relativeIn', () => {
  it('formats deterministically', () => {
    expect(formatCronRun(utc(2026, 3, 9, 7, 5), 'utc')).toEqual({ weekday: 'Mon', date: '2026-03-09', time: '07:05' })
  })

  it('formats relative offsets', () => {
    const t = 1_000_000_000_000
    expect(relativeIn(t + 20_000, t)).toBe('in under a minute')
    expect(relativeIn(t + 5 * 60_000, t)).toBe('in 5 min')
    expect(relativeIn(t + 3 * 3_600_000, t)).toBe('in 3 h')
    expect(relativeIn(t + 125 * 60_000, t)).toBe('in 2 h 5 min')
    expect(relativeIn(t + 3 * 86_400_000, t)).toBe('in 3 d')
  })
})

describe('CronParser markup', () => {
  it('renders a deterministic server state: fields, description and no run times', () => {
    const html = renderToStaticMarkup(createElement(CronParser))
    expect(html).toContain('aria-live="polite"')
    expect(html).toContain('Runs every 15 minutes')
    expect(html).toContain('Calculating upcoming runs')
    expect(html).not.toContain('data-testid="cron-run"')
    expect(html).toContain('Syntax cheat sheet')
  })
})
