import { describe, expect, it } from 'vitest'
import { QUARTZ_PRESETS, describeQuartz, expandList, nextQuartzRuns, parseQuartz, QUARTZ_FIELDS } from '../utils/quartzCron'
import { QUARTZ_CRON_BUILDER_META } from '../tools/meta/quartz-cron-builder'

const utc = (s: string) => new Date(`${s}Z`)
const iso = (dates: Date[]) => dates.map(d => d.toISOString().slice(0, 19))

describe('parseQuartz', () => {
  it('accepts 6 and 7 fields', () => {
    expect(parseQuartz('0 0 12 * * ?').ok).toBe(true)
    expect(parseQuartz('0 0 12 * * ? 2027').ok).toBe(true)
  })

  it('points 5-field input to Unix cron', () => {
    const r = parseQuartz('30 9 * * 1-5')
    expect(r.ok).toBe(false)
    expect(r.error).toMatch(/Unix/)
  })

  it('requires ? in exactly one day field', () => {
    expect(parseQuartz('0 0 12 * * MON').ok).toBe(false)
    expect(parseQuartz('0 0 12 1 * MON').ok).toBe(false)
    expect(parseQuartz('0 0 12 ? * ?').ok).toBe(false)
    expect(parseQuartz('0 0 12 ? * MON').ok).toBe(true)
  })

  it('rejects ? outside the day fields and out-of-range values', () => {
    expect(parseQuartz('? 0 12 * * ?').ok).toBe(false)
    expect(parseQuartz('60 0 12 * * ?').ok).toBe(false)
    expect(parseQuartz('0 0 24 * * ?').ok).toBe(false)
    expect(parseQuartz('0 0 12 ? * 8').ok).toBe(false)
    expect(parseQuartz('0 0 12 * * ? 1969').ok).toBe(false)
  })

  it('accepts the special characters in the right fields only', () => {
    for (const ok of ['0 0 12 L * ?', '0 0 12 L-3 * ?', '0 0 12 15W * ?', '0 0 12 LW * ?', '0 0 12 ? * 6L', '0 0 12 ? * 6#3']) {
      expect(parseQuartz(ok).ok, ok).toBe(true)
    }
    for (const bad of ['0 0 12 ? * 6#6', '0 0 L * * ?', '0 0 12 32W * ?', '0 0 12 ? * 15W']) {
      expect(parseQuartz(bad).ok, bad).toBe(false)
    }
  })

  it('every preset is valid', () => {
    for (const p of QUARTZ_PRESETS) expect(parseQuartz(p.expression).ok, p.expression).toBe(true)
  })
})

describe('expandList', () => {
  it('expands steps, ranges and names', () => {
    expect(expandList('0/15', QUARTZ_FIELDS[0])).toEqual([0, 15, 30, 45])
    expect(expandList('MON-FRI', QUARTZ_FIELDS[5])).toEqual([2, 3, 4, 5, 6])
    expect(expandList('JAN,JUL', QUARTZ_FIELDS[4])).toEqual([1, 7])
  })
})

describe('nextQuartzRuns', () => {
  const from = utc('2026-01-01T00:00:00')

  it('handles seconds', () => {
    expect(iso(nextQuartzRuns('0/30 * * * * ?', from, 3, 'utc'))).toEqual(['2026-01-01T00:00:30', '2026-01-01T00:01:00', '2026-01-01T00:01:30'])
  })

  it('handles n-th and last weekdays', () => {
    expect(iso(nextQuartzRuns('0 0 12 ? * 6#3', from, 3, 'utc'))).toEqual(['2026-01-16T12:00:00', '2026-02-20T12:00:00', '2026-03-20T12:00:00'])
    expect(iso(nextQuartzRuns('0 0 17 ? * 6L', from, 2, 'utc'))).toEqual(['2026-01-30T17:00:00', '2026-02-27T17:00:00'])
  })

  it('handles L, L-n, W and LW', () => {
    expect(iso(nextQuartzRuns('0 0 18 L * ?', from, 2, 'utc'))).toEqual(['2026-01-31T18:00:00', '2026-02-28T18:00:00'])
    expect(iso(nextQuartzRuns('0 0 0 L-2 * ?', from, 1, 'utc'))).toEqual(['2026-01-29T00:00:00'])
    // 15 Feb 2026 is a Sunday: the nearest weekday is Monday 16 Feb.
    expect(iso(nextQuartzRuns('0 0 9 15W * ?', utc('2026-02-01T00:00:00'), 1, 'utc'))).toEqual(['2026-02-16T09:00:00'])
    // 1 Feb 2026 is a Sunday: 1W does not jump back into January, it moves to Monday 2 Feb.
    expect(iso(nextQuartzRuns('0 0 9 1W * ?', utc('2026-01-31T00:00:00'), 1, 'utc'))).toEqual(['2026-02-02T09:00:00'])
    // 31 Jan 2026 is a Saturday: the last weekday is Friday 30 Jan.
    expect(iso(nextQuartzRuns('0 0 9 LW * ?', from, 1, 'utc'))).toEqual(['2026-01-30T09:00:00'])
  })

  it('respects the year field and returns nothing for impossible dates', () => {
    expect(iso(nextQuartzRuns('0 0 12 1 1 ? 2028', from, 2, 'utc'))).toEqual(['2028-01-01T12:00:00'])
    expect(nextQuartzRuns('0 0 12 30 2 ?', from, 1, 'utc')).toEqual([])
  })

  it('never returns the start time itself', () => {
    const at = utc('2026-01-01T12:00:00')
    expect(iso(nextQuartzRuns('0 0 12 * * ?', at, 1, 'utc'))).toEqual(['2026-01-02T12:00:00'])
  })
})

describe('describeQuartz', () => {
  it('explains common schedules', () => {
    expect(describeQuartz('0 30 9 ? * MON-FRI')).toBe('At 09:30:00, on Monday through Friday.')
    expect(describeQuartz('0 0 18 L * ?')).toBe('At 18:00:00, on the last day of the month.')
    expect(describeQuartz('0 0 9 LW * ?')).toBe('At 09:00:00, on the last weekday (Monday to Friday) of the month.')
  })

  it('matches the example on the tool page', () => {
    const ex = QUARTZ_CRON_BUILDER_META.guide!.example!
    expect(ex.output.startsWith(describeQuartz(ex.input))).toBe(true)
  })
})
