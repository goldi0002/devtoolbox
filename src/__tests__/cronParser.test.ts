import { describe, expect, it } from 'vitest'
import { parseCronExpression } from '../utils/cronParser'

describe('parseCronExpression validation', () => {
  it.each([
    '* * * * *',
    '*/15 * * * *',
    '0 0 * * 0',
    '59 23 31 12 7',
    '0 9 * * 1-5',
    '0,30 8-17 * * *',
    '0 0 1 jan *',
    '0 0 * * mon-fri',
    '0 0 ? * sun',
    '0 0 * * ?',
    '10-40/10 * * * *',
    '5/15 * * * *',
    '@daily',
    '@hourly',
  ])('accepts %s', expr => {
    const r = parseCronExpression(expr)
    expect(r.error).toBeUndefined()
    expect(r.isValid).toBe(true)
  })

  it.each([
    ['61 * * * *', 'Invalid minute value "61": must be between 0 and 59.'],
    ['60 * * * *', 'Invalid minute value "60": must be between 0 and 59.'],
    ['* 24 * * *', 'Invalid hour value "24": must be between 0 and 23.'],
    ['* * 0 * *', 'Invalid day-of-month value "0": must be between 1 and 31.'],
    ['* * 32 * *', 'Invalid day-of-month value "32": must be between 1 and 31.'],
    ['* * * 13 *', 'Invalid month value "13": must be between 1 and 12.'],
    ['* * * 0 *', 'Invalid month value "0": must be between 1 and 12.'],
    ['* * * * 8', 'Invalid day-of-week value "8": must be between 0 and 7.'],
    ['* * * foo *', 'Invalid month value "foo": expected 1-12 or a name.'],
    ['* * * * funday', 'Invalid day-of-week value "funday": expected 0-7 or a name.'],
    ['*/0 * * * *', 'Invalid minute step "0": must be a positive integer.'],
    ['*/x * * * *', 'Invalid minute step "x": must be a positive integer.'],
    ['30-10 * * * *', 'Invalid minute range "30-10": start must not be greater than end.'],
    ['1-2-3 * * * *', 'Invalid minute range "1-2-3": expected a-b.'],
    ['1,,2 * * * *', 'Invalid minute field "1,,2": empty list item.'],
    ['1,70 * * * *', 'Invalid minute value "70": must be between 0 and 59.'],
    ['? * * * *', '"?" is only allowed in the day-of-month and day-of-week fields, not minute.'],
    ['0 0 L * *', 'Invalid day-of-month value "l": L, W and # are not supported (use 1-31).'],
    ['0 0 * * 1#2', 'Invalid day-of-week value "1#2": L, W and # are not supported (use 0-7 or a name).'],
  ])('rejects %s', (expr, message) => {
    const r = parseCronExpression(expr)
    expect(r.isValid).toBe(false)
    expect(r.error).toBe(message)
    expect(r.nextRuns).toEqual([])
  })

  it('rejects wrong field counts', () => {
    expect(parseCronExpression('* * * *').isValid).toBe(false)
    expect(parseCronExpression('* * * * * *').isValid).toBe(false)
  })

  it('computes next runs for ranges with steps', () => {
    const r = parseCronExpression('10-40/10 * * * *')
    expect(r.nextRuns.length).toBe(5)
    for (const run of r.nextRuns) {
      // The parser matches local time, and some zones are offset by a half hour.
      expect([10, 20, 30, 40]).toContain(new Date(run).getMinutes())
    }
  })

  it('labels month names correctly', () => {
    expect(parseCronExpression('0 0 1 1 *').description).toContain('at month Jan')
  })
})

describe('parseCronExpression day-of-month / day-of-week semantics', () => {
  // Local-time start so getDate()/getDay() agree with the parser; runs are reported via toUTCString.
  const from = new Date(2026, 0, 1, 0, 0, 0) // Thu 2026-01-01
  const asRuns = (...dates: Date[]) => dates.map(d => d.toUTCString())

  it('fires on the 13th OR on Fridays when both are restricted', () => {
    const r = parseCronExpression('0 0 13 * 5', from)
    expect(r.nextRuns).toEqual(
      asRuns(
        new Date(2026, 0, 2), // Fri
        new Date(2026, 0, 9), // Fri
        new Date(2026, 0, 13), // Tue the 13th
        new Date(2026, 0, 16), // Fri
        new Date(2026, 0, 23), // Fri
      ),
    )
  })

  it('applies only day-of-month when day-of-week is *', () => {
    const r = parseCronExpression('0 0 13 * *', from)
    expect(r.nextRuns).toEqual(
      asRuns(new Date(2026, 0, 13), new Date(2026, 1, 13), new Date(2026, 2, 13), new Date(2026, 3, 13), new Date(2026, 4, 13)),
    )
  })

  it('applies only day-of-week when day-of-month is *', () => {
    const r = parseCronExpression('0 0 * * 5', from)
    expect(r.nextRuns).toEqual(
      asRuns(new Date(2026, 0, 2), new Date(2026, 0, 9), new Date(2026, 0, 16), new Date(2026, 0, 23), new Date(2026, 0, 30)),
    )
  })

  it('treats ? like * for the unrestricted field', () => {
    const r = parseCronExpression('0 0 13 * ?', from)
    expect(r.nextRuns[0]).toBe(new Date(2026, 0, 13).toUTCString())
  })

  it('describes the either-or rule only when both day fields are restricted', () => {
    const both = parseCronExpression('0 0 15 * 1').description
    expect(both).toContain('day of month 15 or at day of week Mon')
    expect(both).toContain('either')
    expect(parseCronExpression('0 0 15 * *').description).not.toContain('either')
    expect(parseCronExpression('0 0 * * 1').description).not.toContain('either')
  })
})
