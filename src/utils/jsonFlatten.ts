export type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue }

export type FlattenNotation = 'dot' | 'bracket'

export interface FlattenOptions {
  /** Separator between object keys. Default `.`. */
  delimiter?: string
  /** `dot`: arrays use the delimiter (`a.0.b`). `bracket`: arrays use `a[0].b`. Default `dot`. */
  notation?: FlattenNotation
  /** Keep empty objects and arrays as `{}` / `[]` leaf values. Default true; if false they are dropped. */
  preserveEmpty?: boolean
}

export type FlattenResult = { ok: true; value: Record<string, JsonValue> } | { ok: false; error: string }
export type UnflattenResult = { ok: true; value: JsonValue } | { ok: false; error: string }

export const MAX_DEPTH = 64
export const MAX_KEYS = 100_000
export const MAX_ARRAY_INDEX = 100_000
/** Keys that are never assigned when unflattening (prototype pollution guard). */
export const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(['__proto__', 'constructor', 'prototype'])

const hasOwn = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k)
const isPlainObject = (v: unknown): v is Record<string, JsonValue> =>
  v !== null && typeof v === 'object' && !Array.isArray(v)
const CANONICAL_INDEX = /^(0|[1-9]\d*)$/

class FlattenError extends Error {}

function resolveOptions(options: FlattenOptions) {
  const delimiter = options.delimiter ?? '.'
  const notation = options.notation ?? 'dot'
  if (delimiter === '') throw new FlattenError('The delimiter cannot be empty.')
  if (delimiter.includes('\\')) throw new FlattenError('The delimiter cannot contain a backslash (it is the escape character).')
  if (notation === 'bracket' && delimiter.includes('[')) {
    throw new FlattenError('In bracket notation the delimiter cannot contain "[".')
  }
  return { delimiter, notation, preserveEmpty: options.preserveEmpty ?? true }
}

/**
 * Escaping rule: inside a key, a backslash is written `\\`, every character that appears in the delimiter
 * is prefixed with a backslash, in bracket notation `[` is prefixed too, and in dot notation an object key that
 * looks like an array index (`0`, `12`) gets a leading backslash so it is not read back as an array index.
 */
export function escapeKey(key: string, delimiter: string, notation: FlattenNotation): string {
  const special = new Set<string>(['\\', ...delimiter])
  if (notation === 'bracket') special.add('[')
  let out = ''
  for (const ch of key) out += special.has(ch) ? `\\${ch}` : ch
  if (notation === 'dot' && CANONICAL_INDEX.test(key)) out = `\\${out}`
  return out
}

export function flattenJson(input: JsonValue, options: FlattenOptions = {}): FlattenResult {
  try {
    const { delimiter, notation, preserveEmpty } = resolveOptions(options)
    if (input === null || typeof input !== 'object') {
      throw new FlattenError('Flatten needs an object or an array at the top level.')
    }
    const out: Record<string, JsonValue> = Object.create(null)
    let count = 0
    const put = (path: string, value: JsonValue) => {
      if (++count > MAX_KEYS) throw new FlattenError(`Too many entries (limit ${MAX_KEYS.toLocaleString('en-US')}).`)
      out[path] = value
    }
    const walk = (value: JsonValue, path: string, depth: number) => {
      if (depth > MAX_DEPTH) throw new FlattenError(`Nesting is deeper than ${MAX_DEPTH} levels.`)
      if (value !== null && typeof value === 'object') {
        if (Array.isArray(value)) {
          if (value.length === 0) {
            if (preserveEmpty && depth > 0) put(path, [])
            return
          }
          value.forEach((item, i) => {
            const next = notation === 'bracket' ? `${path}[${i}]` : path === '' && depth === 0 ? `${i}` : `${path}${delimiter}${i}`
            walk(item, next, depth + 1)
          })
          return
        }
        const keys = Object.keys(value)
        if (keys.length === 0) {
          if (preserveEmpty && depth > 0) put(path, {})
          return
        }
        for (const key of keys) {
          const esc = escapeKey(key, delimiter, notation)
          const next = depth === 0 ? esc : `${path}${delimiter}${esc}`
          walk(value[key], next, depth + 1)
        }
        return
      }
      put(path, value)
    }
    walk(input, '', 0)
    return { ok: true, value: out }
  } catch (e) {
    if (e instanceof FlattenError) return { ok: false, error: e.message }
    throw e
  }
}

type Segment = { kind: 'key'; key: string } | { kind: 'index'; index: number }

/** Split one flat path into segments, honouring the escape rule described on `escapeKey`. */
export function parsePath(path: string, delimiter: string, notation: FlattenNotation): Segment[] {
  const segments: Segment[] = []
  let cur = ''
  let escaped = false // the open segment contained an escape, so it is always a key
  let open = false // a key segment is in progress (a trailing delimiter therefore yields an empty key)
  const flush = () => {
    if (notation === 'dot' && !escaped && CANONICAL_INDEX.test(cur)) segments.push({ kind: 'index', index: Number(cur) })
    else segments.push({ kind: 'key', key: cur })
    cur = ''
    escaped = false
    open = false
  }
  let i = 0
  while (i < path.length) {
    const ch = path[i]
    if (ch === '\\') {
      if (i + 1 >= path.length) throw new FlattenError(`Path "${path}" ends with a lone backslash.`)
      cur += path[i + 1]
      escaped = true
      open = true
      i += 2
    } else if (path.startsWith(delimiter, i)) {
      flush()
      open = true
      i += delimiter.length
    } else if (notation === 'bracket' && ch === '[') {
      const close = path.indexOf(']', i)
      const digits = close === -1 ? '' : path.slice(i + 1, close)
      if (!CANONICAL_INDEX.test(digits)) {
        throw new FlattenError(`Path "${path}" has a "[" that is not an array index; write a literal "[" as "\\[".`)
      }
      if (open) flush()
      segments.push({ kind: 'index', index: Number(digits) })
      i = close + 1
      if (path.startsWith(delimiter, i)) {
        i += delimiter.length
        open = true
      }
    } else {
      cur += ch
      open = true
      i++
    }
  }
  if (open || segments.length === 0) flush()
  return segments
}

export function unflattenJson(input: JsonValue, options: FlattenOptions = {}): UnflattenResult {
  try {
    const { delimiter, notation } = resolveOptions(options)
    if (!isPlainObject(input)) {
      throw new FlattenError('Unflatten needs a JSON object whose keys are flat paths.')
    }
    const paths = Object.keys(input)
    if (paths.length === 0) return { ok: true, value: {} }
    if (paths.length > MAX_KEYS) throw new FlattenError(`Too many entries (limit ${MAX_KEYS.toLocaleString('en-US')}).`)

    let root: JsonValue | undefined
    const sealed = new WeakSet<object>() // containers that came from an `{}` / `[]` leaf: nothing may be added below
    const gaps = new WeakMap<object, Set<number>>() // array slots padded with null, still free to be claimed

    for (const path of paths) {
      const leaf = input[path]
      let value: JsonValue = leaf
      if (leaf !== null && typeof leaf === 'object') {
        const empty = Array.isArray(leaf) ? leaf.length === 0 : Object.keys(leaf).length === 0
        if (!empty) throw new FlattenError(`Value at "${path}" must be a primitive, {} or []: the input is already nested.`)
        value = Array.isArray(leaf) ? [] : {}
        sealed.add(value)
      }
      const segments = parsePath(path, delimiter, notation)
      if (segments.length > MAX_DEPTH) throw new FlattenError(`Path "${path}" is deeper than ${MAX_DEPTH} levels.`)
      for (const s of segments) {
        if (s.kind === 'key' && FORBIDDEN_KEYS.has(s.key)) {
          throw new FlattenError(`Refused: path "${path}" contains the reserved key "${s.key}".`)
        }
        if (s.kind === 'index' && s.index > MAX_ARRAY_INDEX) {
          throw new FlattenError(`Path "${path}" uses an array index above ${MAX_ARRAY_INDEX.toLocaleString('en-US')}.`)
        }
      }
      const conflict = () =>
        new FlattenError(`Conflict at "${path}": it clashes with another path (value vs. container, or object vs. array).`)
      const fresh = (s: Segment): JsonValue => (s.kind === 'index' ? [] : {})

      if (root === undefined) root = fresh(segments[0])
      let node: JsonValue = root
      segments.forEach((seg, d) => {
        if (node === null || typeof node !== 'object' || sealed.has(node)) throw conflict()
        if ((seg.kind === 'index') !== Array.isArray(node)) throw conflict()
        const last = d === segments.length - 1
        let existing: JsonValue | undefined
        if (seg.kind === 'index') {
          const arr = node as JsonValue[]
          while (arr.length <= seg.index) {
            gaps.set(arr, (gaps.get(arr) ?? new Set<number>()).add(arr.length))
            arr.push(null)
          }
          existing = gaps.get(arr)?.has(seg.index) ? undefined : arr[seg.index]
        } else {
          existing = hasOwn(node, seg.key) ? (node as Record<string, JsonValue>)[seg.key] : undefined
        }
        if (last) {
          if (existing !== undefined) throw conflict()
          store(node, seg, value, gaps)
        } else if (existing === undefined) {
          const child = fresh(segments[d + 1])
          store(node, seg, child, gaps)
          node = child
        } else {
          node = existing
        }
      })
    }
    return { ok: true, value: root as JsonValue }
  } catch (e) {
    if (e instanceof FlattenError) return { ok: false, error: e.message }
    throw e
  }
}

function store(node: JsonValue, seg: Segment, value: JsonValue, gaps: WeakMap<object, Set<number>>) {
  if (seg.kind === 'index') {
    gaps.get(node as object)?.delete(seg.index)
    ;(node as JsonValue[])[seg.index] = value
  } else {
    // defineProperty never triggers setters, so even a hostile key could not reach a prototype.
    Object.defineProperty(node, seg.key, { value, enumerable: true, writable: true, configurable: true })
  }
}
