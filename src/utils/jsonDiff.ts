export type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue }

export type JsonType = 'null' | 'boolean' | 'number' | 'string' | 'array' | 'object'

export type ChangeKind = 'added' | 'removed' | 'changed' | 'type-changed'

export interface JsonChange {
  kind: ChangeKind
  /** JSONPath-style location, e.g. `$.user.tags[0]` or `$["first name"]`. */
  path: string
  before?: JsonValue
  after?: JsonValue
}

export interface JsonDiffOptions {
  /** Treat arrays as unordered collections: only items missing from one side are reported. */
  ignoreArrayOrder?: boolean
  /** Treat an object key whose value is null the same as a missing key. Array items are never affected. */
  nullEqualsMissing?: boolean
}

/** Per-side input cap that keeps the diff responsive on the main thread. */
export const MAX_CHARS = 2_000_000

export type ParseResult =
  | { ok: true; value: JsonValue }
  | { ok: false; error: string; line?: number; column?: number }

function failsWithToken(prefix: string): boolean {
  try {
    JSON.parse(prefix)
    return false
  } catch (err) {
    return err instanceof Error && err.message.startsWith('Unexpected token')
  }
}

/**
 * Some engines name the bad token but not where it is. A prefix fails with "Unexpected token" exactly
 * when it includes that token, so a binary search over prefix length finds it.
 */
function firstBadToken(text: string): number {
  let lo = 1
  let hi = text.length
  if (!failsWithToken(text)) return text.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (failsWithToken(text.slice(0, mid))) hi = mid
    else lo = mid + 1
  }
  return lo - 1
}

/** Reads the 1-based line and column out of a JSON.parse error message, when the engine reports a position. */
export function locateJsonError(text: string, message: string): { line: number; column: number } | null {
  const lc = /line (\d+) column (\d+)/.exec(message)
  if (lc) return { line: Number(lc[1]), column: Number(lc[2]) }
  const pos = /position (\d+)/.exec(message)
  let index: number
  if (pos) index = Math.min(Number(pos[1]), text.length)
  else if (/end of JSON|Unexpected end/i.test(message)) index = text.length
  else if (message.startsWith('Unexpected token') && text.length <= 200_000) index = firstBadToken(text)
  else return null
  const before = text.slice(0, index).split('\n')
  return { line: before.length, column: before[before.length - 1].length + 1 }
}

export function parseJsonInput(text: string): ParseResult {
  if (!text.trim()) return { ok: false, error: 'Enter some JSON.' }
  try {
    return { ok: true, value: JSON.parse(text) as JsonValue }
  } catch (err) {
    const error = err instanceof Error ? err.message : 'Invalid JSON.'
    const where = locateJsonError(text, error)
    return where ? { ok: false, error, ...where } : { ok: false, error }
  }
}

export function jsonType(value: JsonValue): JsonType {
  if (value === null) return 'null'
  if (Array.isArray(value)) return 'array'
  return typeof value as JsonType
}

const IDENTIFIER = /^[A-Za-z_$][A-Za-z0-9_$]*$/

export function childPath(parent: string, key: string | number): string {
  if (typeof key === 'number') return `${parent}[${key}]`
  return IDENTIFIER.test(key) ? `${parent}.${key}` : `${parent}[${JSON.stringify(key)}]`
}

/** Stable string form with object keys sorted, so equal values compare equal regardless of key order. */
export function canonicalJson(value: JsonValue): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`
  if (value !== null && typeof value === 'object') {
    const keys = Object.keys(value).sort()
    return `{${keys.map(k => `${JSON.stringify(k)}:${canonicalJson(value[k])}`).join(',')}}`
  }
  return JSON.stringify(value)
}

function diffUnorderedArrays(a: JsonValue[], b: JsonValue[], path: string, out: JsonChange[]) {
  const remaining = new Map<string, number[]>()
  b.forEach((item, i) => {
    const key = canonicalJson(item)
    remaining.set(key, [...(remaining.get(key) ?? []), i])
  })
  const matchedRight = new Set<number>()
  a.forEach((item, i) => {
    const indexes = remaining.get(canonicalJson(item))
    if (indexes && indexes.length > 0) {
      matchedRight.add(indexes.shift() as number)
    } else {
      out.push({ kind: 'removed', path: childPath(path, i), before: item })
    }
  })
  b.forEach((item, i) => {
    if (!matchedRight.has(i)) out.push({ kind: 'added', path: childPath(path, i), after: item })
  })
}

function walk(a: JsonValue, b: JsonValue, path: string, options: JsonDiffOptions, out: JsonChange[]) {
  const typeA = jsonType(a)
  const typeB = jsonType(b)
  if (typeA !== typeB) {
    out.push({ kind: 'type-changed', path, before: a, after: b })
    return
  }
  if (typeA === 'array') {
    const left = a as JsonValue[]
    const right = b as JsonValue[]
    if (options.ignoreArrayOrder) {
      diffUnorderedArrays(left, right, path, out)
      return
    }
    const shared = Math.min(left.length, right.length)
    for (let i = 0; i < shared; i++) walk(left[i], right[i], childPath(path, i), options, out)
    for (let i = shared; i < left.length; i++) out.push({ kind: 'removed', path: childPath(path, i), before: left[i] })
    for (let i = shared; i < right.length; i++) out.push({ kind: 'added', path: childPath(path, i), after: right[i] })
    return
  }
  if (typeA === 'object') {
    const left = a as Record<string, JsonValue>
    const right = b as Record<string, JsonValue>
    const nullAsMissing = options.nullEqualsMissing === true
    for (const key of Object.keys(left)) {
      if (!Object.prototype.hasOwnProperty.call(right, key)) {
        if (nullAsMissing && left[key] === null) continue
        out.push({ kind: 'removed', path: childPath(path, key), before: left[key] })
      } else {
        walk(left[key], right[key], childPath(path, key), options, out)
      }
    }
    for (const key of Object.keys(right)) {
      if (!Object.prototype.hasOwnProperty.call(left, key)) {
        if (nullAsMissing && right[key] === null) continue
        out.push({ kind: 'added', path: childPath(path, key), after: right[key] })
      }
    }
    return
  }
  if (a !== b) out.push({ kind: 'changed', path, before: a, after: b })
}

/** Lists every structural difference between two JSON values. Key order never counts as a change. */
export function diffJson(a: JsonValue, b: JsonValue, options: JsonDiffOptions = {}): JsonChange[] {
  const out: JsonChange[] = []
  walk(a, b, '$', options, out)
  return out
}

export function summarizeChanges(changes: JsonChange[]): Record<ChangeKind, number> {
  const counts: Record<ChangeKind, number> = { added: 0, removed: 0, changed: 0, 'type-changed': 0 }
  for (const change of changes) counts[change.kind]++
  return counts
}

/** Short single-line preview of a value for display. */
export function previewValue(value: JsonValue | undefined, max = 80): string {
  if (value === undefined) return ''
  const text = JSON.stringify(value)
  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}

const MARKERS: Record<ChangeKind, string> = { added: '+', removed: '-', changed: '~', 'type-changed': '~' }

/** One-line text form of a change, used for the copyable report. */
export function formatChangeLine(change: JsonChange): string {
  const marker = MARKERS[change.kind]
  if (change.kind === 'added') return `${marker} ${change.path}: ${previewValue(change.after)}`
  if (change.kind === 'removed') return `${marker} ${change.path}: ${previewValue(change.before)}`
  return `${marker} ${change.path}: ${previewValue(change.before)} → ${previewValue(change.after)}`
}

export type ChangeFilter = 'all' | ChangeKind

/** Filters by kind and by a case-insensitive substring of the path. */
export function filterChanges(changes: JsonChange[], filter: ChangeFilter, query: string): JsonChange[] {
  const q = query.trim().toLowerCase()
  return changes.filter(c => (filter === 'all' || c.kind === filter) && (!q || c.path.toLowerCase().includes(q)))
}

/** Splits a path built by `childPath` back into its keys (strings) and indexes (numbers). */
export function parsePath(path: string): Array<string | number> {
  const out: Array<string | number> = []
  let i = path.startsWith('$') ? 1 : 0
  while (i < path.length) {
    if (path[i] === '.') {
      let j = i + 1
      while (j < path.length && path[j] !== '.' && path[j] !== '[') j++
      out.push(path.slice(i + 1, j))
      i = j
    } else if (path[i] === '[' && path[i + 1] === '"') {
      let j = i + 2
      while (j < path.length && path[j] !== '"') j += path[j] === '\\' ? 2 : 1
      out.push(JSON.parse(path.slice(i + 1, j + 1)) as string)
      i = j + 2
    } else if (path[i] === '[') {
      const j = path.indexOf(']', i)
      out.push(Number(path.slice(i + 1, j)))
      i = j + 1
    } else {
      i++
    }
  }
  return out
}

/** The first key of a path ("$.a.b" gives "a"), or "$" for the root. */
export function topLevelKey(path: string): string {
  const first = parsePath(path)[0]
  return first === undefined ? '$' : String(first)
}

/** RFC 6901 JSON Pointer for a path ("$.a[0]" gives "/a/0"; the root is ""). */
export function pathToPointer(path: string): string {
  return parsePath(path)
    .map(seg => `/${String(seg).replace(/~/g, '~0').replace(/\//g, '~1')}`)
    .join('')
}

export interface PatchOperation {
  op: 'add' | 'remove' | 'replace'
  path: string
  value?: JsonValue
}

/**
 * RFC 6902 patch that turns the original into the changed document. Only exact for the positional
 * array comparison: with "ignore array order" the indexes do not describe a replayable edit.
 */
export function toJsonPatch(changes: JsonChange[]): PatchOperation[] {
  const ops: PatchOperation[] = changes.map(c => {
    const path = pathToPointer(c.path)
    if (c.kind === 'removed') return { op: 'remove', path }
    if (c.kind === 'added') return { op: 'add', path, value: c.after as JsonValue }
    return { op: 'replace', path, value: c.after as JsonValue }
  })
  // Removing array items shifts later indexes, so within one array remove from the end first.
  const slots = new Map<string, number[]>()
  ops.forEach((op, i) => {
    const m = /^(.*)\/(\d+)$/.exec(op.path)
    if (op.op === 'remove' && m && /\[\d+\]$/.test(changes[i].path)) {
      slots.set(m[1], [...(slots.get(m[1]) ?? []), i])
    }
  })
  for (const idx of slots.values()) {
    const sorted = idx.map(i => ops[i]).sort((a, b) => Number(b.path.split('/').pop()) - Number(a.path.split('/').pop()))
    idx.forEach((slot, k) => { ops[slot] = sorted[k] })
  }
  return ops
}

/** Pretty-prints JSON text, or returns null when it does not parse. */
export function formatJsonText(text: string): string | null {
  const r = parseJsonInput(text)
  return r.ok ? JSON.stringify(r.value, null, 2) : null
}
