import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import {
  analyzeCsvInput,
  analyzeJsonInput,
  delimiterName,
  formatBytes,
  jsonErrorLocation,
  offsetToLocation,
  parseCsvTable,
  splitCsvRecords,
  tableFromObjects,
  wrapObjectInArray,
} from '../utils/jsonCsvInsights'
import JsonCsvConverter from '../components/tools/JsonCsvConverter'

describe('offsetToLocation / jsonErrorLocation', () => {
  it('maps offsets to line and column', () => {
    expect(offsetToLocation('ab\ncd', 4)).toEqual({ line: 2, column: 2 })
    expect(offsetToLocation('ab', 0)).toEqual({ line: 1, column: 1 })
  })
  it('reads the position or line/column wordings', () => {
    expect(jsonErrorLocation('a\nbcd', 'Unexpected token in JSON at position 3')).toEqual({ line: 2, column: 2 })
    expect(jsonErrorLocation('x', 'bad (line 3 column 7)')).toEqual({ line: 3, column: 7 })
    expect(jsonErrorLocation('x', 'nothing useful')).toBeNull()
  })
})

describe('analyzeJsonInput', () => {
  it('describes a valid array', () => {
    expect(analyzeJsonInput('[{"a":1,"b":{"c":2}},{"a":3}]')).toEqual({ kind: 'array', rows: 2, objects: 2, columns: 2 })
  })
  it('counts unflattened columns when flatten is off', () => {
    const info = analyzeJsonInput('[{"a":1,"b":{"c":2,"d":3}}]', true)
    expect(info.kind === 'array' && info.columns).toBe(3)
    const raw = analyzeJsonInput('[{"a":1,"b":{"c":2,"d":3}}]', false)
    expect(raw.kind === 'array' && raw.columns).toBe(2)
  })
  it('flags objects, scalars, empty and invalid input', () => {
    expect(analyzeJsonInput('{"a":1}').kind).toBe('object')
    expect(analyzeJsonInput('5').kind).toBe('scalar')
    expect(analyzeJsonInput('  ').kind).toBe('empty')
    expect(analyzeJsonInput('[\n  {"a": 1,}\n]').kind).toBe('invalid')
  })
  it('wraps an object in an array', () => {
    expect(JSON.parse(wrapObjectInArray('{"a":1}'))).toEqual([{ a: 1 }])
  })
})

describe('CSV analysis', () => {
  it('keeps quoted newlines in one record and tracks lines', () => {
    const { records } = splitCsvRecords('a,b\n"x\ny",2\n3,4')
    expect(records.map((r) => r.line)).toEqual([1, 2, 4])
  })
  it('reports rows, columns, ragged rows and unterminated quotes', () => {
    const ok = analyzeCsvInput('a,b\n1,2\n3\n4,5,6', ',')
    expect(ok).toMatchObject({ kind: 'ok', rows: 3, columns: 2, raggedLines: [3, 4], unterminatedQuoteLine: null })
    const q = analyzeCsvInput('a,b\n1,"oops\n2,3', ',')
    expect(q.kind === 'ok' && q.unterminatedQuoteLine).toBe(2)
    expect(analyzeCsvInput('', ',').kind).toBe('empty')
  })
  it('builds preview tables', () => {
    expect(parseCsvTable('a,b\n"1,5",2', ',')).toEqual({ headers: ['a', 'b'], rows: [['1,5', '2']] })
    expect(parseCsvTable('1,2', ',', false).headers).toEqual(['Column 1', 'Column 2'])
    expect(tableFromObjects([{ a: 1, b: { c: 2 } }, { a: 3 }])).toEqual({
      headers: ['a', 'b'],
      rows: [['1', '{"c":2}'], ['3', '']],
    })
  })
  it('names delimiters and formats sizes', () => {
    expect(delimiterName('\t')).toBe('tab')
    expect(formatBytes(2048)).toBe('2.0 KB')
  })
})

describe('JsonCsvConverter markup', () => {
  it('renders the tablist, status region and the validity chip', () => {
    const html = renderToStaticMarkup(createElement(JsonCsvConverter))
    expect(html).toContain('role="tablist"')
    expect(html).toContain('Valid JSON array · 2 objects · 7 columns')
    expect(html).toContain('aria-live="polite"')
  })
})
