import { describe, expect, it } from 'vitest'
import {
  childPath,
  diffJson,
  filterChanges,
  formatJsonText,
  locateJsonError,
  parseJsonInput,
  parsePath,
  pathToPointer,
  toJsonPatch,
  topLevelKey,
  type JsonValue,
} from '../utils/jsonDiff'

describe('locateJsonError', () => {
  it('reads positions from engine messages and from the text end', () => {
    expect(locateJsonError('{\n  "a": x}', 'Unexpected token x at position 9')).toEqual({ line: 2, column: 8 })
    expect(locateJsonError('{', 'Expected } (line 3 column 4)')).toEqual({ line: 3, column: 4 })
    expect(locateJsonError('{"a":', 'Unexpected end of JSON input')).toEqual({ line: 1, column: 6 })
    expect(locateJsonError('x', 'nothing useful')).toBeNull()
    expect(locateJsonError('{\n  "a": 1,\n  "b": }', 'Unexpected token \'}\', "b": }" is not valid JSON')).toEqual({ line: 3, column: 8 })
  })
  it('is attached to parse failures when known', () => {
    const r = parseJsonInput('{"a":')
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.line).toBe(1)
    const bad = parseJsonInput('{\n  "a": 1,\n  "b": }')
    expect(bad.ok).toBe(false)
    if (!bad.ok) expect([bad.line, bad.column]).toEqual([3, 8])
  })
})

describe('nullEqualsMissing', () => {
  it('treats null object values as missing on either side', () => {
    expect(diffJson({ a: 1, b: null }, { a: 1 }, { nullEqualsMissing: true })).toEqual([])
    expect(diffJson({ a: 1 }, { a: 1, b: null }, { nullEqualsMissing: true })).toEqual([])
    expect(diffJson({ a: 1, b: null }, { a: 1 })).toHaveLength(1)
  })
  it('still reports real differences and leaves arrays and non-null values alone', () => {
    expect(diffJson({ b: 0 }, {}, { nullEqualsMissing: true })).toHaveLength(1)
    expect(diffJson({ b: [null] }, { b: [] }, { nullEqualsMissing: true })).toHaveLength(1)
    expect(diffJson({ b: null }, { b: 1 }, { nullEqualsMissing: true })).toHaveLength(1)
  })
})

describe('filterChanges', () => {
  const changes = diffJson({ a: 1, b: 'x', c: { d: 1 } }, { a: 2, b: 5, e: 1, c: { d: 2 } })
  it('filters by kind and path text', () => {
    expect(filterChanges(changes, 'all', '')).toHaveLength(4)
    expect(filterChanges(changes, 'added', '').map(c => c.path)).toEqual(['$.e'])
    expect(filterChanges(changes, 'type-changed', '').map(c => c.path)).toEqual(['$.b'])
    expect(filterChanges(changes, 'all', ' C.D ').map(c => c.path)).toEqual(['$.c.d'])
  })
})

describe('paths', () => {
  it('round-trips paths built by childPath', () => {
    const path = childPath(childPath(childPath('$', 'a b'), 2), 'q"x')
    expect(parsePath(path)).toEqual(['a b', 2, 'q"x'])
    expect(parsePath('$')).toEqual([])
    expect(topLevelKey('$.user.name')).toBe('user')
    expect(topLevelKey('$')).toBe('$')
  })
  it('builds escaped JSON pointers', () => {
    expect(pathToPointer('$')).toBe('')
    expect(pathToPointer('$.a.tags[1]')).toBe('/a/tags/1')
    expect(pathToPointer('$["a/b"]["c~d"]')).toBe('/a~1b/c~0d')
  })
})

type Container = Record<string, JsonValue> | JsonValue[]

/** Minimal RFC 6902 applier for the test: just the operations toJsonPatch emits. */
function applyPatch(doc: JsonValue, ops: ReturnType<typeof toJsonPatch>): JsonValue {
  let root = structuredClone(doc)
  for (const op of ops) {
    if (op.path === '') {
      root = op.value as JsonValue
      continue
    }
    const segs = op.path
      .slice(1)
      .split('/')
      .map(s => s.replace(/~1/g, '/').replace(/~0/g, '~'))
    const last = segs.pop() as string
    let parent = root as Container
    for (const s of segs) parent = (parent as Record<string, Container>)[s]
    if (Array.isArray(parent)) {
      const i = Number(last)
      if (op.op === 'remove') parent.splice(i, 1)
      else if (op.op === 'add') parent.splice(i, 0, op.value as JsonValue)
      else parent[i] = op.value as JsonValue
    } else if (op.op === 'remove') delete parent[last]
    else parent[last] = op.value as JsonValue
  }
  return root
}

describe('toJsonPatch', () => {
  it('emits add, remove and replace operations', () => {
    const ops = toJsonPatch(diffJson({ a: 1, b: 2 }, { a: 3, c: 4 }))
    expect(ops).toEqual([
      { op: 'replace', path: '/a', value: 3 },
      { op: 'remove', path: '/b' },
      { op: 'add', path: '/c', value: 4 },
    ])
  })
  it('replaces the whole document on a root type change', () => {
    expect(toJsonPatch(diffJson([1], { a: 1 }))).toEqual([{ op: 'replace', path: '', value: { a: 1 } }])
  })
  it('removes array tails from the end so indexes stay valid', () => {
    const ops = toJsonPatch(diffJson({ t: [1, 2, 3, 4] }, { t: [1] }))
    expect(ops.map(o => o.path)).toEqual(['/t/3', '/t/2', '/t/1'])
  })
  it('replays to the changed document', () => {
    const a: JsonValue = { k: [1, { x: 1, y: [1, 2, 3] }, 'a'], 'a/b': { 'c~d': 1 }, gone: true, t: 'x' }
    const b: JsonValue = { k: [1, { x: 2, y: [1] }], 'a/b': { 'c~d': 2 }, t: [1, 2], n: null, m: [1, 2] }
    expect(applyPatch(a, toJsonPatch(diffJson(a, b)))).toEqual(b)
    const c: JsonValue = { l: [1] }
    const d: JsonValue = { l: [1, 2, { z: 1 }] }
    expect(applyPatch(c, toJsonPatch(diffJson(c, d)))).toEqual(d)
  })
})

describe('formatJsonText', () => {
  it('pretty-prints valid JSON and rejects the rest', () => {
    expect(formatJsonText('{"a":[1]}')).toBe('{\n  "a": [\n    1\n  ]\n}')
    expect(formatJsonText('{')).toBeNull()
  })
})
