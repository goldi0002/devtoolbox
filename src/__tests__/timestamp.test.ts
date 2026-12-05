import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import { clockReadout, detectInput, formatDate, isValidZone, relativeTime, shiftTimestamp } from '../utils/timestamp'
import TimestampConverter from '../components/tools/data-tools/TimestampConverter'

describe('detectInput', () => {
  it('classifies seconds, milliseconds, iso, local strings and garbage', () => {
    expect(detectInput('1710460800').kind).toBe('seconds')
    expect(detectInput('1710460800000').kind).toBe('milliseconds')
    expect(detectInput('2024-03-15T12:30:00Z').kind).toBe('iso')
    expect(detectInput('March 15, 2024 10:00').kind).toBe('local-string')
    expect(detectInput('nope').kind).toBe('invalid')
    expect(detectInput('nope').error).toMatch(/valid Unix timestamp/)
    expect(detectInput('  ').kind).toBe('empty')
  })
  it('treats seconds and ms as the same instant', () => {
    expect(detectInput('1710460800').date?.getTime()).toBe(detectInput('1710460800000').date?.getTime())
  })
  it('handles negative seconds', () => {
    expect(detectInput('-86400').date?.toISOString()).toBe('1969-12-31T00:00:00.000Z')
  })
})

describe('formatDate', () => {
  const d = new Date(1710460800000)
  it('formats fixed values', () => {
    const f = formatDate(d, 'UTC')
    expect(f.iso).toBe('2024-03-15T00:00:00.000Z')
    expect(f.utc).toBe('Fri, 15 Mar 2024 00:00:00 GMT')
    expect(f.unixSeconds).toBe('1710460800')
  })
  it('applies the chosen zone', () => {
    expect(formatDate(d, 'Asia/Tokyo').localeDate).toContain('15')
    expect(formatDate(d, 'America/Los_Angeles').localeDate).toContain('14')
  })
  it('falls back for an unknown zone', () => {
    expect(isValidZone('Mars/Base')).toBe(false)
    expect(() => formatDate(d, 'Mars/Base')).not.toThrow()
  })
})

describe('relativeTime / shift / clock', () => {
  const now = 1_700_000_000_000
  it('describes past and future', () => {
    expect(relativeTime(now - 3 * 86_400_000, now)).toBe('3 days ago')
    expect(relativeTime(now + 2 * 3_600_000, now)).toBe('in 2 hours')
    expect(relativeTime(now + 200, now)).toBe('just now')
  })
  it('shifts and rejects out-of-range', () => {
    expect(shiftTimestamp(1000, 3_600_000)).toBe(3_601_000)
    expect(shiftTimestamp(8.64e15, 86_400_000)).toBeNull()
  })
  it('builds a clock readout', () => {
    expect(clockReadout(1500)).toEqual({ seconds: '1', milliseconds: '1500', iso: '1970-01-01T00:00:01.500Z' })
  })
})

describe('TimestampConverter markup', () => {
  it('server render is static: labelled controls, empty clock, no result values', () => {
    const html = renderToStaticMarkup(createElement(TimestampConverter))
    expect(html).toContain('Time zone')
    expect(html).toContain('Current time')
    expect(html).toContain('Loading timestamp preview')
    expect(html).not.toMatch(/\d{13}/)
  })
})
