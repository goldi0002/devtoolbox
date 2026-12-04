/**
 * JSON key sorter. It uses its own small parser instead of JSON.parse so that values survive exactly:
 * number literals (including integers beyond 2^53), string escapes and duplicate keys are kept as written.
 */

export type SortOrder = 'asc' | 'desc'
export type DuplicateKeys = 'keep' | 'last'
/** Spaces per level (0 = minified), or a tab. */
export type SortIndent = 0 | 2 | 4 | 'tab'

export interface SortOptions {
  order?: SortOrder
  /** Compare keys ignoring letter case (ties fall back to code-unit order). Default false. */
  caseInsensitive?: boolean
  /** Sort every nested object. If false only the top-level value is sorted. Default true. */
  recursive?: boolean
  /** Also sort arrays whose items are all primitives (null, booleans, numbers, strings). Default false. */
  sortPrimitiveArrays?: boolean
  /** `keep` leaves repeated keys in place (stable); `last` drops all but the last, like JSON.parse. Default keep. */
  duplicates?: DuplicateKeys
  indent?: SortIndent
}

export interface SortStats {
  /** Objects whose key order was looked at. */
  objectsSorted: number
  /** Keys that appeared more than once in the same object. */
  duplicateKeys: number
  /** Integer literals outside the safe range of a JavaScript number (kept exactly). */
  unsafeIntegers: number
}

export type SortResult = ({ ok: true; output: string } & SortStats) | { ok: false; error: string }

export const MAX_PARSE_DEPTH = 500

type Node =
  | { t: 'prim'; raw: string; kind: 'null' | 'boolean' | 'number' | 'string' }
  | { t: 'array'; items: Node[] }
  | { t: 'object'; entries: { key: string; rawKey: string; value: Node }[] }

class JsonSyntaxError extends Error {}

const NUMBER = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y
const WS = /[ \t\r\n]*/y

function parse(text: string, stats: SortStats): Node {
  let pos = 0
  const fail = (msg: string): never => {
    const before = text.slice(0, pos)
    const line = before.split('\n').length
    const col = pos - before.lastIndexOf('\n')
    throw new JsonSyntaxError(`${msg} at line ${line}, column ${col}.`)
  }
  const skip = () => {
    WS.lastIndex = pos
    WS.exec(text)
    pos = WS.lastIndex
  }
  const str = (): { raw: string; value: string } => {
    const start = pos
    pos++
    while (pos < text.length) {
      const c = text.charCodeAt(pos)
      if (c === 0x22) {
        pos++
        const raw = text.slice(start, pos)
        try {
          return { raw, value: JSON.parse(raw) as string }
        } catch {
          pos = start
          return fail('Invalid string escape')
        }
      }
      if (c < 0x20) return fail('Control character in string')
      pos += c === 0x5c ? 2 : 1
    }
    pos = start
    return fail('Unterminated string')
  }
  const value = (depth: number): Node => {
    if (depth > MAX_PARSE_DEPTH) return fail(`Nesting is deeper than ${MAX_PARSE_DEPTH} levels`)
    skip()
    const ch = text[pos]
    if (ch === '{') {
      pos++
      const entries: { key: string; rawKey: string; value: Node }[] = []
      skip()
      if (text[pos] === '}') {
        pos++
        return { t: 'object', entries }
      }
      for (;;) {
        skip()
        if (text[pos] !== '"') return fail('Expected a string key')
        const k = str()
        skip()
        if (text[pos] !== ':') return fail('Expected ":"')
        pos++
        entries.push({ key: k.value, rawKey: k.raw, value: value(depth + 1) })
        skip()
        if (text[pos] === ',') {
          pos++
          continue
        }
        if (text[pos] === '}') {
          pos++
          return { t: 'object', entries }
        }
        return fail('Expected "," or "}"')
      }
    }
    if (ch === '[') {
      pos++
      const items: Node[] = []
      skip()
      if (text[pos] === ']') {
        pos++
        return { t: 'array', items }
      }
      for (;;) {
        items.push(value(depth + 1))
        skip()
        if (text[pos] === ',') {
          pos++
          continue
        }
        if (text[pos] === ']') {
          pos++
          return { t: 'array', items }
        }
        return fail('Expected "," or "]"')
      }
    }
    if (ch === '"') return { t: 'prim', kind: 'string', raw: str().raw }
    for (const [word, kind] of [['true', 'boolean'], ['false', 'boolean'], ['null', 'null']] as const) {
      if (text.startsWith(word, pos)) {
        pos += word.length
        return { t: 'prim', kind, raw: word }
      }
    }
    NUMBER.lastIndex = pos
    const m = NUMBER.exec(text)
    if (m) {
      pos += m[0].length
      if (/^-?\d+$/.test(m[0]) && !Number.isSafeInteger(Number(m[0]))) stats.unsafeIntegers++
      return { t: 'prim', kind: 'number', raw: m[0] }
    }
    return pos >= text.length ? fail('Unexpected end of input') : fail(`Unexpected character "${ch}"`)
  }
  skip()
  if (pos >= text.length) fail('Enter some JSON')
  const root = value(0)
  skip()
  if (pos < text.length) fail('Unexpected data after the JSON value')
  return root
}

function compareKeys(a: string, b: string, caseInsensitive: boolean): number {
  if (caseInsensitive) {
    const la = a.toLowerCase()
    const lb = b.toLowerCase()
    if (la !== lb) return la < lb ? -1 : 1
  }
  return a === b ? 0 : a < b ? -1 : 1
}

const KIND_RANK = { null: 0, boolean: 1, number: 2, string: 3 } as const

function comparePrimitives(a: Extract<Node, { t: 'prim' }>, b: Extract<Node, { t: 'prim' }>, ci: boolean): number {
  if (a.kind !== b.kind) return KIND_RANK[a.kind] - KIND_RANK[b.kind]
  if (a.kind === 'boolean') return a.raw === b.raw ? 0 : a.raw === 'false' ? -1 : 1
  if (a.kind === 'string') return compareKeys(JSON.parse(a.raw) as string, JSON.parse(b.raw) as string, ci)
  if (a.kind === 'number') {
    if (/^-?\d+$/.test(a.raw) && /^-?\d+$/.test(b.raw)) {
      const x = BigInt(a.raw)
      const y = BigInt(b.raw)
      return x === y ? 0 : x < y ? -1 : 1
    }
    const x = Number(a.raw)
    const y = Number(b.raw)
    return x === y ? 0 : x < y ? -1 : 1
  }
  return 0
}

function sortNode(node: Node, o: Required<Omit<SortOptions, 'indent'>>, stats: SortStats, isRoot: boolean): Node {
  const descend = o.recursive || isRoot
  if (node.t === 'object') {
    let entries = node.entries
    if (descend) {
      stats.objectsSorted++
      const lastIndex = new Map<string, number>()
      entries.forEach((e, i) => lastIndex.set(e.key, i))
      stats.duplicateKeys += entries.length - lastIndex.size
      if (o.duplicates === 'last') entries = entries.filter((e, i) => lastIndex.get(e.key) === i)
      const dir = o.order === 'desc' ? -1 : 1
      // Array.prototype.sort is stable, so equal keys (duplicates) keep their original relative order.
      entries = [...entries].sort((a, b) => dir * compareKeys(a.key, b.key, o.caseInsensitive))
    }
    return {
      t: 'object',
      entries: entries.map(e => ({ ...e, value: o.recursive ? sortNode(e.value, o, stats, false) : e.value })),
    }
  }
  if (node.t === 'array') {
    let items = node.items
    if (o.sortPrimitiveArrays && descend && items.every(i => i.t === 'prim')) {
      const dir = o.order === 'desc' ? -1 : 1
      items = [...items].sort(
        (a, b) => dir * comparePrimitives(a as Extract<Node, { t: 'prim' }>, b as Extract<Node, { t: 'prim' }>, o.caseInsensitive),
      )
    }
    return { t: 'array', items: items.map(i => (o.recursive ? sortNode(i, o, stats, false) : i)) }
  }
  return node
}

function serialize(node: Node, indent: SortIndent): string {
  const unit = indent === 'tab' ? '\t' : ' '.repeat(indent)
  const pretty = unit !== ''
  const write = (n: Node, level: number): string => {
    if (n.t === 'prim') return n.raw
    const pad = (l: number) => (pretty ? `\n${unit.repeat(l)}` : '')
    if (n.t === 'array') {
      if (n.items.length === 0) return '[]'
      return `[${n.items.map(i => pad(level + 1) + write(i, level + 1)).join(',')}${pad(level)}]`
    }
    if (n.entries.length === 0) return '{}'
    const sep = pretty ? ': ' : ':'
    return `{${n.entries.map(e => `${pad(level + 1)}${e.rawKey}${sep}${write(e.value, level + 1)}`).join(',')}${pad(level)}}`
  }
  return write(node, 0)
}

export function sortJson(text: string, options: SortOptions = {}): SortResult {
  const stats: SortStats = { objectsSorted: 0, duplicateKeys: 0, unsafeIntegers: 0 }
  try {
    const tree = parse(text, stats)
    const o = {
      order: options.order ?? 'asc',
      caseInsensitive: options.caseInsensitive ?? false,
      recursive: options.recursive ?? true,
      sortPrimitiveArrays: options.sortPrimitiveArrays ?? false,
      duplicates: options.duplicates ?? 'keep',
    }
    const sorted = sortNode(tree, o, stats, true)
    return { ok: true, output: serialize(sorted, options.indent ?? 2), ...stats }
  } catch (e) {
    if (e instanceof JsonSyntaxError) return { ok: false, error: e.message }
    throw e
  }
}
