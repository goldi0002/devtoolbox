import { describe, expect, it } from 'vitest'
import {
  CHEAT_SHEET_DOCUMENT,
  JSONPATH_CHEAT_SHEET,
  checkJsonInput,
  jsonPathErrorPosition,
  lineColumnToOffset,
  queryJsonPath,
  queryJsonPathText,
  type JsonValue,
} from '../utils/jsonPath'

describe('cheat sheet', () => {
  const data = JSON.parse(CHEAT_SHEET_DOCUMENT) as JsonValue
  it.each(JSONPATH_CHEAT_SHEET.map(e => [e.syntax, e] as const))('%s example evaluates as documented', (_syntax, entry) => {
    const r = queryJsonPath(data, entry.example)
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.matches).toHaveLength(entry.expectedMatches)
  })

  it('documents exact results for a few entries', () => {
    const values = (expr: string) => {
      const r = queryJsonPath(data, expr)
      return r.ok ? r.matches.map(m => m.value) : r.error
    }
    expect(values('$.store.book[::-1].title')).toEqual(['Moby Dick', 'Sword of Honour', 'Sayings of the Century'])
    expect(values('$.store.book[-1].title')).toEqual(['Moby Dick'])
    expect(values("$.store.book[?(@.category == 'fiction' && !@.isbn)].title")).toEqual(['Sword of Honour'])
  })

  it('rejects syntax that is not listed (no functions or script expressions)', () => {
    expect(queryJsonPath(data, '$.store.book.length()').ok).toBe(false)
    expect(queryJsonPath(data, '$.store.book[(@.length-1)]').ok).toBe(false)
  })
})

describe('checkJsonInput', () => {
  it('parses valid JSON', () => {
    expect(checkJsonInput('{"a":1}')).toEqual({ ok: true, value: { a: 1 } })
  })

  it('reports line, column and an offset inside the text for invalid JSON', () => {
    const text = '{\n  "a": 1,\n  "b": oops\n}'
    const r = checkJsonInput(text)
    expect(r.ok).toBe(false)
    if (!r.ok) {
      expect(r.line).toBe(3)
      expect(r.offset).toBeGreaterThan(0)
      expect(r.offset).toBeLessThanOrEqual(text.length)
      expect(text.slice(0, r.offset).split('\n').length).toBe(r.line)
    }
  })

  it('points at the end for truncated input', () => {
    const r = checkJsonInput('{"a": [1, 2')
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.line).toBe(1)
  })

  it('maps line and column to offsets', () => {
    expect(lineColumnToOffset('ab\ncd', 2, 2)).toBe(4)
    expect(lineColumnToOffset('ab\ncd', 9, 1)).toBe(5)
    expect(lineColumnToOffset('ab', 1, 99)).toBe(2)
  })
})

describe('jsonPathErrorPosition', () => {
  it('extracts the position from parser errors', () => {
    const r = queryJsonPathText('{}', '$.store[')
    expect(r.ok).toBe(false)
    if (!r.ok) expect(typeof jsonPathErrorPosition(r.error)).toBe('number')
  })
  it('returns undefined for other errors', () => {
    expect(jsonPathErrorPosition('Enter a JSONPath expression')).toBeUndefined()
  })
})
