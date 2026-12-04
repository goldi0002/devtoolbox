import { describe, it, expect } from 'vitest'
import { sortJson, type SortOptions } from '../utils/jsonSort'

const out = (text: string, o?: SortOptions) => {
  const r = sortJson(text, { indent: 0, ...o })
  if (!r.ok) throw new Error(r.error)
  return r.output
}
const err = (text: string) => {
  const r = sortJson(text)
  if (r.ok) throw new Error('expected an error')
  return r.error
}

describe('sortJson keys', () => {
  it('sorts ascending by default, recursively', () => {
    expect(out('{"b":1,"a":{"z":1,"y":[{"d":1,"c":2}]}}')).toBe('{"a":{"y":[{"c":2,"d":1}],"z":1},"b":1}')
  })
  it('sorts descending', () => {
    expect(out('{"a":1,"c":2,"b":3}', { order: 'desc' })).toBe('{"c":2,"b":3,"a":1}')
  })
  it('is case-sensitive by default (uppercase first) and optionally case-insensitive', () => {
    const src = '{"b":1,"B":2,"a":3,"A":4}'
    expect(out(src)).toBe('{"A":4,"B":2,"a":3,"b":1}')
    expect(out(src, { caseInsensitive: true })).toBe('{"A":4,"a":3,"B":2,"b":1}')
    expect(out(src, { caseInsensitive: true, order: 'desc' })).toBe('{"b":1,"B":2,"a":3,"A":4}')
  })
  it('sorts keys as text, so "10" comes before "2"', () => {
    expect(out('{"2":1,"10":2,"1":3}')).toBe('{"1":3,"10":2,"2":1}')
  })
  it('sorts only the top level when not recursive', () => {
    expect(out('{"b":{"z":1,"y":2},"a":[{"d":1,"c":2}]}', { recursive: false })).toBe('{"a":[{"d":1,"c":2}],"b":{"z":1,"y":2}}')
  })
  it('does nothing to scalars and empty containers', () => {
    expect(out('42')).toBe('42')
    expect(out('"hi"')).toBe('"hi"')
    expect(out('null')).toBe('null')
    expect(out('{}')).toBe('{}')
    expect(out('[]')).toBe('[]')
    expect(out('{"b":{},"a":[]}')).toBe('{"a":[],"b":{}}')
  })
  it('keeps array order by default', () => {
    expect(out('{"a":[3,1,2]}')).toBe('{"a":[3,1,2]}')
  })
})

describe('sortJson primitive arrays', () => {
  const opts: SortOptions = { sortPrimitiveArrays: true }
  it('sorts numbers numerically and strings by code unit', () => {
    expect(out('[10,9,100,-1,2.5]', opts)).toBe('[-1,2.5,9,10,100]')
    expect(out('["b","a","C"]', opts)).toBe('["C","a","b"]')
    expect(out('["b","a","C"]', { ...opts, caseInsensitive: true })).toBe('["a","b","C"]')
    expect(out('[1,3,2]', { ...opts, order: 'desc' })).toBe('[3,2,1]')
  })
  it('orders mixed types null < boolean < number < string', () => {
    expect(out('["a",2,true,null,false,1]', opts)).toBe('[null,false,true,1,2,"a"]')
  })
  it('leaves arrays that contain objects or arrays alone, but still sorts inside them', () => {
    expect(out('[2,{"b":1,"a":2},1]', opts)).toBe('[2,{"a":2,"b":1},1]')
    expect(out('[[2,1],[1]]', opts)).toBe('[[1,2],[1]]')
  })
  it('compares big integers exactly', () => {
    expect(out('[9007199254740993,9007199254740992,9007199254740994]', opts)).toBe(
      '[9007199254740992,9007199254740993,9007199254740994]',
    )
  })
  it('respects recursive=false', () => {
    expect(out('{"a":[2,1]}', { ...opts, recursive: false })).toBe('{"a":[2,1]}')
    expect(out('[2,1]', { ...opts, recursive: false })).toBe('[1,2]')
  })
})

describe('sortJson exact preservation', () => {
  it('keeps number literals exactly as written', () => {
    const src = '{"b":12345678901234567890,"a":[1.0,1e5,-0,0.10,1E+2,1.5e-7]}'
    expect(out(src)).toBe('{"a":[1.0,1e5,-0,0.10,1E+2,1.5e-7],"b":12345678901234567890}')
  })
  it('counts integers beyond the safe range', () => {
    const r = sortJson('[9007199254740993, 5, -9007199254740993, 1.5]')
    expect(r.ok && r.unsafeIntegers).toBe(2)
  })
  it('keeps string escapes and unicode as written', () => {
    const src = '{"b":"\\u00e9\\n\\/","a":"é","\\u0063":1}'
    expect(out(src)).toBe('{"a":"é","b":"\\u00e9\\n\\/","\\u0063":1}')
  })
  it('sorts by the decoded key, not the raw escape text', () => {
    expect(out('{"\\u0062":1,"a":2}')).toBe('{"a":2,"\\u0062":1}')
  })
  it('does not mutate values: sorted output parses to an equal document', () => {
    const src = '{"z":[1,{"y":null,"x":true}],"a":{"c":"s","b":0.5}}'
    const canon = (v: unknown): unknown =>
      Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).sort().map(([k, x]) => [k, canon(x)])) : v
    expect(canon(JSON.parse(out(src)))).toEqual(canon(JSON.parse(src)))
  })
  it('is idempotent', () => {
    const once = out('{"b":1,"a":{"d":1,"c":2}}')
    expect(out(once)).toBe(once)
  })
  it('does not treat __proto__ specially', () => {
    expect(out('{"b":1,"__proto__":{"x":1},"a":2}')).toBe('{"__proto__":{"x":1},"a":2,"b":1}')
    expect(({} as Record<string, unknown>).x).toBeUndefined()
  })
})

describe('sortJson duplicate keys', () => {
  it('keeps duplicates in their original relative order by default and counts them', () => {
    const r = sortJson('{"b":1,"a":2,"b":3,"a":4}', { indent: 0 })
    expect(r.ok && r.output).toBe('{"a":2,"a":4,"b":1,"b":3}')
    expect(r.ok && r.duplicateKeys).toBe(2)
  })
  it('can keep only the last value like JSON.parse', () => {
    expect(out('{"b":1,"a":2,"b":3}', { duplicates: 'last' })).toBe('{"a":2,"b":3}')
  })
  it('counts duplicates in nested objects', () => {
    const r = sortJson('{"x":{"a":1,"a":2}}')
    expect(r.ok && r.duplicateKeys).toBe(1)
  })
})

describe('sortJson indent', () => {
  const src = '{"b":[1,{"d":1}],"a":{},"c":[]}'
  it('formats with 2 spaces by default', () => {
    const r = sortJson(src)
    expect(r.ok && r.output).toBe('{\n  "a": {},\n  "b": [\n    1,\n    {\n      "d": 1\n    }\n  ],\n  "c": []\n}')
  })
  it('supports 4 spaces, tabs and minified', () => {
    const four = sortJson('{"a":[1]}', { indent: 4 })
    expect(four.ok && four.output).toBe('{\n    "a": [\n        1\n    ]\n}')
    const tab = sortJson('{"a":1}', { indent: 'tab' })
    expect(tab.ok && tab.output).toBe('{\n\t"a": 1\n}')
    expect(out(' { "a" : 1 , "b" : [ 1 , 2 ] } ')).toBe('{"a":1,"b":[1,2]}')
  })
})

describe('sortJson errors', () => {
  it('reports position for syntax errors', () => {
    expect(err('{"a":1,}')).toMatch(/line 1, column 8/)
    expect(err('{\n"a":\n}')).toMatch(/line 3/)
  })
  it.each([
    '', '   ', '{', '[1,2', '{"a" 1}', "{'a':1}", '[1,]', '01', '+1', '1.', '.5', 'NaN', 'tru', '"abc', '"a\nb"', '"\\x"', '{"a":1} x',
  ])('rejects %j', text => {
    expect(sortJson(text).ok).toBe(false)
  })
  it('rejects very deep nesting without overflowing the stack', () => {
    expect(err('['.repeat(2000) + ']'.repeat(2000))).toMatch(/deeper/)
  })
  it('accepts allowed whitespace and top-level scalars', () => {
    expect(sortJson('\t\r\n true \n').ok).toBe(true)
  })
})
