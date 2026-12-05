import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import HttpStatusLookup from '../components/tools/web-tools/HttpStatusLookup'
import {
  MOST_USED,
  STATUSES,
  classCounts,
  classOf,
  filterStatuses,
  parseStatusHash,
  resultSummary,
  statusLine,
} from '../utils/httpStatus'

describe('httpStatus data', () => {
  it('has unique codes, complete fields and valid related codes', () => {
    const codes = STATUSES.map((s) => s.code)
    expect(new Set(codes).size).toBe(codes.length)
    for (const s of STATUSES) {
      expect(s.causes.length).toBeGreaterThan(0)
      expect(s.fix.length).toBeGreaterThan(0)
      expect(s.rfc).toMatch(/^RFC \d+/)
      for (const r of s.related) expect(codes).toContain(r)
      expect(s.related).not.toContain(s.code)
    }
    for (const c of MOST_USED) expect(codes).toContain(c)
  })
})

describe('filterStatuses', () => {
  it('matches code, name and description', () => {
    expect(filterStatuses('404', 'all').map((s) => s.code)).toEqual([404])
    expect(filterStatuses('unauthorized', 'all').map((s) => s.code)).toEqual([401])
    expect(filterStatuses('rate limit', 'all').map((s) => s.code)).toEqual([429])
  })
  it('filters by class and supports 4xx queries', () => {
    expect(filterStatuses('', '5xx').every((s) => classOf(s.code) === '5xx')).toBe(true)
    expect(filterStatuses('3xx', 'all')).toHaveLength(filterStatuses('', '3xx').length)
    expect(filterStatuses('404', '5xx')).toEqual([])
    expect(filterStatuses('  ', 'all')).toHaveLength(STATUSES.length)
  })
  it('counts per class for a query', () => {
    const c = classCounts('')
    expect(c.all).toBe(STATUSES.length)
    expect(c['1xx'] + c['2xx'] + c['3xx'] + c['4xx'] + c['5xx']).toBe(c.all)
    expect(classCounts('timeout')['5xx']).toBe(1)
  })
})

describe('helpers', () => {
  it('parses hashes', () => {
    expect(parseStatusHash('#404')).toBe(404)
    expect(parseStatusHash('404')).toBe(404)
    expect(parseStatusHash('#999')).toBeNull()
    expect(parseStatusHash('#abc')).toBeNull()
    expect(parseStatusHash('')).toBeNull()
  })
  it('builds status lines and summaries', () => {
    expect(statusLine({ code: 404, label: 'Not Found' })).toBe('HTTP/1.1 404 Not Found')
    expect(resultSummary(0, 25, 'zzz')).toContain('No status codes match')
    expect(resultSummary(25, 25, '')).toBe('Showing all 25 status codes.')
    expect(resultSummary(1, 25, '404')).toBe('1 status code shown of 25.')
  })
})

describe('HttpStatusLookup markup', () => {
  it('renders a list of all codes, chips and an empty detail state', () => {
    const html = renderToStaticMarkup(createElement(HttpStatusLookup))
    for (const s of STATUSES) expect(html).toContain(`>${s.label}<`)
    expect(html).toContain('aria-pressed="true"')
    expect(html).toContain('Select a status code')
    expect(html).toContain('aria-live="polite"')
  })
})
