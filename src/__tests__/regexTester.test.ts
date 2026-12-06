import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import RegexTester from '../components/tools/text-tools/RegexTester'
import {
  MAX_MATCHES,
  applyReplace,
  buildRegex,
  buildSegments,
  findMatches,
  friendlyRegexError,
  hasNestedQuantifier,
  runRegexJob,
  lineColumn,
  matchesToText,
  summarize,
} from '../utils/regexTester'

describe('buildRegex', () => {
  it('returns no regex and no error for an empty pattern', () => {
    expect(buildRegex('', 'g')).toEqual({ regex: null, error: '' })
  })
  it('reports a short friendly error', () => {
    const { regex, error } = buildRegex('(', 'g')
    expect(regex).toBeNull()
    expect(error).not.toMatch(/^Invalid regular expression/)
    expect(error.length).toBeGreaterThan(0)
  })
  it('friendlyRegexError handles non-errors', () => {
    expect(friendlyRegexError('boom')).toBe('Boom')
    expect(friendlyRegexError(new Error(''))).toBe('Invalid regular expression')
  })
})

describe('findMatches', () => {
  it('finds all matches with captures and named groups', () => {
    const { regex } = buildRegex('(?<k>\\w)=(\\d)', 'g')
    const { matches } = findMatches(regex, 'a=1 b=2')
    expect(matches).toHaveLength(2)
    expect(matches[1]).toMatchObject({ value: 'b=2', index: 4, end: 7, captures: ['b', '2'], groups: { k: 'b' } })
  })
  it('finds only the first match without g', () => {
    const { regex } = buildRegex('\\d', '')
    expect(findMatches(regex, '1 2 3').matches).toHaveLength(1)
  })
  it('does not loop forever on empty matches', () => {
    const { regex } = buildRegex('x*', 'g')
    expect(findMatches(regex, 'abc').matches.length).toBe(4)
  })
  it('caps the number of matches and flags truncation', () => {
    const { regex } = buildRegex('a', 'g')
    const r = findMatches(regex, 'a'.repeat(MAX_MATCHES + 20))
    expect(r.matches).toHaveLength(MAX_MATCHES)
    expect(r.truncated).toBe(true)
  })
  it('returns nothing for empty text', () => {
    const { regex } = buildRegex('a', 'g')
    expect(findMatches(regex, '').matches).toEqual([])
  })
})

describe('segments and positions', () => {
  it('splits text around matches', () => {
    const { regex } = buildRegex('\\d+', 'g')
    const text = 'a12b3'
    const { matches } = findMatches(regex, text)
    expect(buildSegments(text, matches).map(s => [s.text, s.match])).toEqual([
      ['a', -1], ['12', 0], ['b', -1], ['3', 1],
    ])
  })
  it('computes line and column', () => {
    expect(lineColumn('ab\ncd', 4)).toEqual({ line: 2, column: 2 })
    expect(lineColumn('ab', 0)).toEqual({ line: 1, column: 1 })
  })
})

describe('summaries and replace', () => {
  it('summarizes counts', () => {
    expect(summarize([], false)).toBe('No matches')
    const { regex } = buildRegex('a', 'g')
    const { matches } = findMatches(regex, 'aab')
    expect(summarize(matches, false)).toBe('2 matches, 1 unique')
    expect(summarize(matches.slice(0, 1), false)).toBe('1 match, 1 unique')
    expect(matchesToText(matches)).toBe('a\na')
  })
  it('applies a replacement with group references', () => {
    const { regex } = buildRegex('(\\w)(\\d)', 'g')
    expect(applyReplace(regex, 'a1 b2', '$2$1').output).toBe('1a 2b')
    expect(applyReplace(null, 'x', 'y').output).toBe('')
  })
})

describe('RegexTester markup', () => {
  const html = renderToStaticMarkup(createElement(RegexTester))
  it('labels the primary controls and exposes a live status region', () => {
    expect(html).toContain('for="regex-pattern"')
    expect(html).toContain('id="regex-test"')
    expect(html).toContain('aria-live="polite"')
    expect(html).toContain('aria-pressed="true"')
  })
  it('renders the empty state with an example action', () => {
    expect(html).toContain('Try the email example')
    expect(html).toContain('Enter a pattern to see matches.')
  })
})

describe('hasNestedQuantifier', () => {
  it.each(['(a+)+$', '(a*)*', '(a|b+)+', '(\\w+\\s?)*', '((a+))+', '(a+){2,}', '(x+x+)+y', '([a-z]+)*$'])(
    'flags %s',
    p => expect(hasNestedQuantifier(p)).toBe(true)
  )
  it.each(['a+', '(ab)+', '(a+)', '(a+)?', '(a+){1}', '[(a+)+]', '\\(a+\\)+', '(?:foo|bar)+', '^\\d{3}-\\d{4}$', '(a+)b+', '', '('])(
    'does not flag %s',
    p => expect(hasNestedQuantifier(p)).toBe(false)
  )
})

describe('runRegexJob', () => {
  it('computes matches and an optional replacement', () => {
    const r = runRegexJob({ pattern: '(\\d)', flags: 'g', text: 'a1b2', replacement: '<$1>' })
    expect(r.matches.map(m => m.value)).toEqual(['1', '2'])
    expect(r.replaced.output).toBe('a<1>b<2>')
    expect(runRegexJob({ pattern: 'a', flags: 'g', text: 'a', replacement: null }).replaced.output).toBe('')
  })
  it('returns no matches for an invalid pattern', () => {
    expect(runRegexJob({ pattern: '(', flags: 'g', text: 'x', replacement: null }).matches).toEqual([])
  })
})
