import { describe, it, expect } from 'vitest'
import { inspectJson, losesPrecision, stripBom, summarizeWarnings } from '../utils/jsonInspect'
import { formatJsonData, indentFromSelectValue, indentToSelectValue } from '../utils/jsonEngine'

describe('stripBom', () => {
  it('removes a leading BOM and reports it', () => {
    expect(stripBom('﻿{"a":1}')).toEqual({ text: '{"a":1}', hadBom: true })
    expect(stripBom('{"a":1}')).toEqual({ text: '{"a":1}', hadBom: false })
    expect(() => JSON.parse(stripBom('﻿{"a":1}').text)).not.toThrow()
  })
})

describe('losesPrecision', () => {
  it('flags integers beyond 2^53 that do not round-trip', () => {
    expect(losesPrecision('9007199254740991')).toBe(false)
    expect(losesPrecision('9007199254740993')).toBe(true)
    expect(losesPrecision('12345678901234567890')).toBe(true)
    expect(losesPrecision('-12345678901234567890')).toBe(true)
    expect(losesPrecision('9007199254740992')).toBe(false)
  })
  it('flags decimals with more than 17 significant digits only', () => {
    expect(losesPrecision('0.1')).toBe(false)
    expect(losesPrecision('3.14159265358979323846')).toBe(true)
    expect(losesPrecision('1.5e300')).toBe(false)
  })
})

describe('inspectJson', () => {
  it('returns no warnings for ordinary JSON', () => {
    expect(inspectJson('{"a":[1,2,{"b":"x,y:{}"}],"c":"\\"a\\""}').warnings).toEqual([])
  })

  it('reports duplicate keys with path and position', () => {
    const r = inspectJson('{\n  "a": 1,\n  "b": {"x": 1, "x": 2},\n  "a": 3\n}')
    expect(r.warnings.map(w => [w.kind, w.path, w.token, w.line])).toEqual([
      ['duplicate-key', '$.b.x', 'x', 3],
      ['duplicate-key', '$.a', 'a', 4],
    ])
  })

  it('treats escaped and plain spellings of a key as the same key', () => {
    const r = inspectJson('{"a":1,"\\u0061":2}')
    expect(r.warnings).toHaveLength(1)
  })

  it('does not confuse keys in sibling objects or array items', () => {
    expect(inspectJson('[{"id":1},{"id":2}]').warnings).toEqual([])
  })

  it('reports numbers that lose precision with their array path', () => {
    const r = inspectJson('{"ids":[1, 12345678901234567890], "ok": 9007199254740991}')
    expect(r.warnings).toEqual([
      { kind: 'precision-loss', path: '$.ids[1]', token: '12345678901234567890', line: 1, column: 12 },
    ])
  })

  it('quotes keys that are not identifiers in the path', () => {
    const r = inspectJson('{"my key":{"n":12345678901234567890}}')
    expect(r.warnings[0].path).toBe('$["my key"].n')
  })

  it('caps the number of warnings', () => {
    const big = '[' + Array.from({ length: 10 }, () => '12345678901234567890').join(',') + ']'
    const r = inspectJson(big, 3)
    expect(r.warnings).toHaveLength(3)
    expect(r.truncated).toBe(true)
  })

  it('summarizes warnings in plain language', () => {
    const lines = summarizeWarnings(inspectJson('{"a":1,"a":2,"n":12345678901234567890}'))
    expect(lines).toHaveLength(2)
    expect(lines[0]).toContain('Duplicate key')
    expect(lines[0]).toContain('$.a')
    expect(lines[1]).toContain('12345678901234567890')
    expect(summarizeWarnings({ warnings: [], truncated: false })).toEqual([])
  })
})

describe('indent select mapping', () => {
  it('round-trips every indent option, including tab', () => {
    for (const v of [2, 3, 4, '\t', 'minified'] as const) {
      expect(indentFromSelectValue(indentToSelectValue(v))).toBe(v)
    }
    expect(indentToSelectValue('\t')).toBe('tab')
    expect(indentFromSelectValue('bogus')).toBe(2)
  })
  it('formats with a real tab character', () => {
    expect(formatJsonData({ a: 1 }, { indent: indentFromSelectValue('tab') })).toBe('{\n\t"a": 1\n}')
  })
})
