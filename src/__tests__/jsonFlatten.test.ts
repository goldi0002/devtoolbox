import { describe, it, expect } from 'vitest'
import {
  flattenJson,
  unflattenJson,
  parsePath,
  escapeKey,
  MAX_DEPTH,
  MAX_KEYS,
  MAX_ARRAY_INDEX,
  type FlattenOptions,
  type JsonValue,
} from '../utils/jsonFlatten'

const flat = (v: JsonValue, o?: FlattenOptions) => {
  const r = flattenJson(v, o)
  if (!r.ok) throw new Error(r.error)
  return { ...r.value }
}
const unflat = (v: JsonValue, o?: FlattenOptions) => {
  const r = unflattenJson(v, o)
  if (!r.ok) throw new Error(r.error)
  return r.value
}
const unflatErr = (v: JsonValue, o?: FlattenOptions) => {
  const r = unflattenJson(v, o)
  if (r.ok) throw new Error('expected an error')
  return r.error
}
const roundTrip = (v: JsonValue, o?: FlattenOptions) => unflat(flat(v, o), o)

describe('flattenJson', () => {
  it('flattens nested objects and arrays with dots', () => {
    expect(flat({ a: { b: 1, c: [10, { d: 2 }] }, e: 'x' })).toEqual({ 'a.b': 1, 'a.c.0': 10, 'a.c.1.d': 2, e: 'x' })
  })
  it('uses brackets for arrays in bracket notation', () => {
    expect(flat({ a: [{ b: 1 }, [2, 3]] }, { notation: 'bracket' })).toEqual({ 'a[0].b': 1, 'a[1][0]': 2, 'a[1][1]': 3 })
  })
  it('supports a custom delimiter, including multi-character ones', () => {
    expect(flat({ a: { b: 1 } }, { delimiter: '/' })).toEqual({ 'a/b': 1 })
    expect(flat({ a: { b: [1] } }, { delimiter: '::' })).toEqual({ 'a::b::0': 1 })
  })
  it('handles a root array', () => {
    expect(flat([1, { a: 2 }])).toEqual({ '0': 1, '1.a': 2 })
    expect(flat([1, { a: 2 }], { notation: 'bracket' })).toEqual({ '[0]': 1, '[1].a': 2 })
  })
  it('keeps empty objects and arrays as leaves by default and drops them on request', () => {
    const v = { a: {}, b: [], c: { d: [] } }
    expect(flat(v)).toEqual({ a: {}, b: [], 'c.d': [] })
    expect(flat(v, { preserveEmpty: false })).toEqual({})
  })
  it('keeps null, booleans, numbers and empty strings', () => {
    expect(flat({ a: null, b: false, c: 0, d: '' })).toEqual({ a: null, b: false, c: 0, d: '' })
  })
  it('escapes keys containing the delimiter, a backslash or (bracket mode) a bracket', () => {
    expect(flat({ 'a.b': { c: 1 } })).toEqual({ 'a\\.b.c': 1 })
    expect(flat({ 'x\\y': 1 })).toEqual({ 'x\\\\y': 1 })
    expect(flat({ 'a[0]': 1 }, { notation: 'bracket' })).toEqual({ 'a\\[0]': 1 })
    expect(escapeKey('a:b', '::', 'dot')).toBe('a\\:b')
  })
  it('escapes numeric object keys in dot notation so they stay object keys', () => {
    expect(flat({ '0': 'x' })).toEqual({ '\\0': 'x' })
    expect(flat({ '0': 'x' }, { notation: 'bracket' })).toEqual({ '0': 'x' })
  })
  it('rejects scalar roots, empty or invalid delimiters', () => {
    expect(flattenJson(5).ok).toBe(false)
    expect(flattenJson(null).ok).toBe(false)
    expect(flattenJson({}, { delimiter: '' }).ok).toBe(false)
    expect(flattenJson({}, { delimiter: '\\' }).ok).toBe(false)
    expect(flattenJson({}, { delimiter: '[', notation: 'bracket' }).ok).toBe(false)
  })
  it('flattens an empty root to an empty object', () => {
    expect(flat({})).toEqual({})
    expect(flat([])).toEqual({})
  })
  it('can hold a literal __proto__ key as plain data', () => {
    const parsed = JSON.parse('{"__proto__":{"x":1}}') as JsonValue
    const out = flat(parsed)
    expect(Object.keys(out)).toEqual(['__proto__.x'])
    expect(({} as Record<string, unknown>).x).toBeUndefined()
  })
  it('enforces the depth cap', () => {
    let deep: JsonValue = 1
    for (let i = 0; i < MAX_DEPTH + 2; i++) deep = { a: deep }
    expect(flattenJson(deep).ok).toBe(false)
    let ok: JsonValue = 1
    for (let i = 0; i < MAX_DEPTH - 1; i++) ok = { a: ok }
    expect(flattenJson(ok).ok).toBe(true)
  })
  it('enforces the entry cap', () => {
    const big = Array.from({ length: MAX_KEYS + 1 }, (_, i) => i)
    const r = flattenJson(big)
    expect(r.ok).toBe(false)
    expect(flattenJson(big.slice(0, 10)).ok).toBe(true)
  })
})

describe('parsePath', () => {
  it('splits dot paths and detects indices', () => {
    expect(parsePath('a.0.b', '.', 'dot')).toEqual([
      { kind: 'key', key: 'a' },
      { kind: 'index', index: 0 },
      { kind: 'key', key: 'b' },
    ])
  })
  it('treats escaped numerics, leading zeros and mixed text as keys', () => {
    expect(parsePath('\\0', '.', 'dot')).toEqual([{ kind: 'key', key: '0' }])
    expect(parsePath('01', '.', 'dot')).toEqual([{ kind: 'key', key: '01' }])
    expect(parsePath('1a', '.', 'dot')).toEqual([{ kind: 'key', key: '1a' }])
  })
  it('parses bracket paths and empty segments', () => {
    expect(parsePath('a[0][1].b', '.', 'bracket')).toEqual([
      { kind: 'key', key: 'a' },
      { kind: 'index', index: 0 },
      { kind: 'index', index: 1 },
      { kind: 'key', key: 'b' },
    ])
    expect(parsePath('', '.', 'dot')).toEqual([{ kind: 'key', key: '' }])
    expect(parsePath('a.', '.', 'dot')).toEqual([{ kind: 'key', key: 'a' }, { kind: 'key', key: '' }])
  })
  it('throws on a lone backslash or a bad bracket', () => {
    expect(() => parsePath('a\\', '.', 'dot')).toThrow()
    expect(() => parsePath('a[x]', '.', 'bracket')).toThrow()
    expect(() => parsePath('a[1', '.', 'bracket')).toThrow()
  })
})

describe('unflattenJson', () => {
  it('rebuilds objects and arrays', () => {
    expect(unflat({ 'a.b': 1, 'a.c.0': 10, 'a.c.1.d': 2, e: 'x' })).toEqual({ a: { b: 1, c: [10, { d: 2 }] }, e: 'x' })
    expect(unflat({ 'a[0].b': 1, 'a[1][0]': 2 }, { notation: 'bracket' })).toEqual({ a: [{ b: 1 }, [2]] })
  })
  it('rebuilds a root array', () => {
    expect(unflat({ '0': 'a', '1.x': 2 })).toEqual(['a', { x: 2 }])
    expect(unflat({ '[0]': 'a' }, { notation: 'bracket' })).toEqual(['a'])
  })
  it('restores empty containers', () => {
    expect(unflat({ a: {}, b: [] })).toEqual({ a: {}, b: [] })
  })
  it('returns an empty object for empty input', () => {
    expect(unflat({})).toEqual({})
  })
  it('pads index gaps with null and lets out-of-order indices fill them', () => {
    expect(unflat({ 'a.2': 'c' })).toEqual({ a: [null, null, 'c'] })
    expect(unflat({ 'a.2': 'c', 'a.0': 'a', 'a.1': 'b' })).toEqual({ a: ['a', 'b', 'c'] })
  })
  it('rejects nested input values', () => {
    expect(unflatErr({ a: { b: 1 } })).toMatch(/primitive/)
    expect(unflatErr({ a: [1] })).toMatch(/primitive/)
    expect(unflattenJson([1] as JsonValue).ok).toBe(false)
    expect(unflattenJson('x').ok).toBe(false)
  })
  it('reports conflicts instead of overwriting', () => {
    expect(unflatErr({ a: 1, 'a.b': 2 })).toMatch(/Conflict/)
    expect(unflatErr({ 'a.b': 2, a: 1 })).toMatch(/Conflict/)
    expect(unflatErr({ 'a.0': 1, 'a.b': 2 })).toMatch(/Conflict/)
    expect(unflatErr({ a: {}, 'a.b': 1 })).toMatch(/Conflict/)
    expect(unflatErr({ a: null, 'a.b': 1 })).toMatch(/Conflict/)
  })
  it('applies the same rules with a custom delimiter', () => {
    expect(unflat({ 'a::b': 1, 'a::c::0': 2 }, { delimiter: '::' })).toEqual({ a: { b: 1, c: [2] } })
  })

  describe('prototype pollution', () => {
    const attacks = [
      '__proto__.polluted',
      'a.__proto__.polluted',
      'constructor.prototype.polluted',
      'a.constructor.prototype.polluted',
      'prototype.polluted',
      '__proto__',
      'a.0.__proto__.polluted',
    ]
    it.each(attacks)('refuses %s', path => {
      const r = unflattenJson({ [path]: 'yes' })
      expect(r.ok).toBe(false)
      expect(({} as Record<string, unknown>).polluted).toBeUndefined()
      expect(Object.prototype.hasOwnProperty.call(Object.prototype, 'polluted')).toBe(false)
    })
    it('refuses __proto__ written via JSON.parse own keys and in bracket notation', () => {
      const parsed = JSON.parse('{"__proto__.polluted":"yes"}') as JsonValue
      expect(unflattenJson(parsed).ok).toBe(false)
      expect(unflattenJson({ 'a[0].__proto__.x': 1 }, { notation: 'bracket' }).ok).toBe(false)
      expect(unflattenJson({ 'x/__proto__/y': 1 }, { delimiter: '/' }).ok).toBe(false)
    })
    it('refuses an escaped reserved key too', () => {
      expect(unflattenJson({ '\\__proto__.x': 1 }).ok).toBe(false)
    })
    it('allows ordinary keys that merely resemble inherited names', () => {
      const v = unflat({ 'toString.x': 1, 'hasOwnProperty': 2 }) as Record<string, unknown>
      expect(Object.keys(v).sort()).toEqual(['hasOwnProperty', 'toString'])
      expect(({} as Record<string, unknown>).x).toBeUndefined()
    })
    it('refuses an overly deep path', () => {
      const path = Array.from({ length: MAX_DEPTH + 1 }, () => 'a').join('.')
      expect(unflatErr({ [path]: 1 })).toMatch(/deeper/)
    })
    it('refuses a huge array index and too many entries', () => {
      expect(unflatErr({ [`a.${MAX_ARRAY_INDEX + 1}`]: 1 })).toMatch(/index/)
      const many: Record<string, JsonValue> = {}
      for (let i = 0; i <= MAX_KEYS; i++) many[`k${i}`] = i
      expect(unflatErr(many)).toMatch(/Too many/)
    })
  })
})

describe('round trip', () => {
  const docs: Array<[string, JsonValue]> = [
    ['mixed nesting', { a: { b: [1, { c: [2, 3] }, []], d: {} }, e: null, f: false, g: '' }],
    ['keys with dots', { 'a.b': { 'c.d': 1 }, 'x': { '.': 2, '..': 3 } }],
    ['keys with backslashes', { 'a\\b': 1, 'a\\': { '\\': 2 }, 'c\\.d': 3 }],
    ['numeric object keys', { '0': 'a', '1': { '2': 'b' }, '01': 'c' }],
    ['empty key', { '': 1, a: { '': { '': 2 } } }],
    ['key with brackets', { 'a[0]': 1, '[x]': { 'y]': 2 } }],
    ['nested arrays', [[1, [2]], [], [{ a: [] }]]],
    ['array of arrays in object', { m: [[1, 2], [3, 4]] }],
    ['null in arrays', { a: [null, null, 1] }],
    ['unicode keys', { 'ключ': { '键.值': 'ok' } }],
  ]
  const variants: Array<[string, FlattenOptions]> = [
    ['dot', {}],
    ['bracket', { notation: 'bracket' }],
    ['slash delimiter', { delimiter: '/' }],
    ['multi-char delimiter', { delimiter: '::' }],
    ['bracket + pipe', { notation: 'bracket', delimiter: '|' }],
  ]
  for (const [vname, opts] of variants) {
    it.each(docs)(`${vname}: %s`, (_n, doc) => {
      expect(roundTrip(doc, opts)).toEqual(doc)
    })
  }
  it('keys containing a partial multi-char delimiter survive', () => {
    const doc = { 'a:': { ':b': 1, 'c:::': 2 } }
    expect(roundTrip(doc, { delimiter: '::' })).toEqual(doc)
  })
  it('is stable: flattening the rebuilt value gives the same flat map', () => {
    const doc: JsonValue = { a: [{ 'b.c': 1 }, {}], d: [] }
    const f1 = flat(doc)
    expect(flat(unflat(f1))).toEqual(f1)
  })
  it('known limits: a root empty array comes back as an empty object, and sparse input gains nulls', () => {
    expect(roundTrip([])).toEqual({})
    expect(unflat({ 'a.1': 'x' })).toEqual({ a: [null, 'x'] })
  })
})
