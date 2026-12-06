/**
 * A small, dependency-free JSONPath evaluator. It never uses eval or new Function:
 * the expression is tokenised and parsed by hand, and filters are evaluated by walking
 * a parsed expression tree.
 *
 * Supported: $, .key, ['key'], ["key"], [n] (negative too), [*], .*, recursive descent (..),
 * slices [a:b:c], unions ['a','b'] / [0,2], and filters [?(@.price < 10 && @.stock)]
 * with ==, !=, <, <=, >, >=, &&, ||, !, parentheses and existence tests (@.key).
 */

export type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue }

export interface JsonPathMatch {
  /** Normalised location, e.g. `$.store.book[0]` or `$['first name']`. */
  path: string
  value: JsonValue
}

export type JsonPathResult =
  | { ok: true; matches: JsonPathMatch[]; truncated: boolean }
  | { ok: false; error: string }

export const MAX_EXPRESSION_LENGTH = 1000
export const MAX_DEPTH = 100
export const MAX_RESULTS = 5000
/** Upper bound on node visits per query, so nested recursive filters cannot run away. */
export const MAX_STEPS = 500000

// ---------------------------------------------------------------------------
// Types of the parsed expression
// ---------------------------------------------------------------------------

type Selector =
  | { type: 'name'; name: string }
  | { type: 'index'; index: number }
  | { type: 'wildcard' }
  | { type: 'slice'; start?: number; end?: number; step: number }
  | { type: 'filter'; expr: FilterExpr }

interface Segment {
  recursive: boolean
  selectors: Selector[]
}

interface ParsedPath {
  root: '$' | '@'
  segments: Segment[]
}

type Literal = null | boolean | number | string

type FilterExpr =
  | { type: 'or' | 'and'; left: FilterExpr; right: FilterExpr }
  | { type: 'not'; operand: FilterExpr }
  | { type: 'compare'; op: CompareOp; left: Operand; right: Operand }
  | { type: 'exists'; path: ParsedPath }
  | { type: 'value'; operand: Operand }

type Operand = { type: 'literal'; value: Literal } | { type: 'path'; path: ParsedPath }

type CompareOp = '==' | '!=' | '<' | '<=' | '>' | '>='

class JsonPathError extends Error {}

// ---------------------------------------------------------------------------
// Parser
// ---------------------------------------------------------------------------

const IDENT_START = /[A-Za-z_$\u0080-￿]/
const IDENT_PART = /[A-Za-z0-9_$\u0080-￿-]/

class Parser {
  pos = 0
  depth = 0
  constructor(private readonly src: string) {}

  fail(message: string, at = this.pos): never {
    throw new JsonPathError(`${message} (at position ${at})`)
  }

  peek(offset = 0): string {
    return this.src[this.pos + offset] ?? ''
  }

  skipWs(): void {
    while (this.pos < this.src.length && /\s/.test(this.src[this.pos])) this.pos++
  }

  atEnd(): boolean {
    return this.pos >= this.src.length
  }

  parseTopLevel(): ParsedPath {
    this.skipWs()
    if (this.peek() !== '$') this.fail('Expression must start with $')
    const path = this.parsePath()
    this.skipWs()
    if (!this.atEnd()) this.fail(`Unexpected character "${this.peek()}"`)
    return path
  }

  /** Parses `$` or `@` followed by segments. */
  parsePath(): ParsedPath {
    const root = this.peek() as '$' | '@'
    this.pos++
    const segments: Segment[] = []
    for (;;) {
      if (this.peek() === '.') {
        if (this.peek(1) === '.') {
          this.pos += 2
          segments.push(this.parseDescent())
        } else {
          this.pos++
          segments.push({ recursive: false, selectors: [this.parseDotMember()] })
        }
      } else if (this.peek() === '[') {
        segments.push({ recursive: false, selectors: this.parseBracket() })
      } else {
        break
      }
    }
    return { root, segments }
  }

  parseDescent(): Segment {
    if (this.peek() === '[') return { recursive: true, selectors: this.parseBracket() }
    return { recursive: true, selectors: [this.parseDotMember()] }
  }

  parseDotMember(): Selector {
    if (this.peek() === '*') {
      this.pos++
      return { type: 'wildcard' }
    }
    const start = this.pos
    if (!IDENT_START.test(this.peek()) && !/[0-9]/.test(this.peek())) {
      this.fail(this.atEnd() ? 'Expected a key name after "."' : `Unexpected character "${this.peek()}" after "."`)
    }
    while (this.pos < this.src.length && IDENT_PART.test(this.src[this.pos])) this.pos++
    return { type: 'name', name: this.src.slice(start, this.pos) }
  }

  parseBracket(): Selector[] {
    const open = this.pos
    this.pos++ // [
    const selectors: Selector[] = []
    for (;;) {
      this.skipWs()
      selectors.push(this.parseBracketSelector())
      this.skipWs()
      if (this.peek() === ',') {
        this.pos++
        continue
      }
      if (this.peek() === ']') {
        this.pos++
        return selectors
      }
      if (this.atEnd()) this.fail('Missing closing "]"', open)
      this.fail(`Unexpected character "${this.peek()}" in brackets`)
    }
  }

  parseBracketSelector(): Selector {
    const c = this.peek()
    if (c === '*') {
      this.pos++
      return { type: 'wildcard' }
    }
    if (c === "'" || c === '"') return { type: 'name', name: this.parseString() }
    if (c === '?') {
      this.pos++
      this.skipWs()
      // Filters are normally written [?(...)]; the parentheses are just a grouping.
      const expr = this.parseOr()
      return { type: 'filter', expr }
    }
    if (c === '-' || c === ':' || /[0-9]/.test(c)) return this.parseIndexOrSlice()
    if (c === ']') this.fail('Empty brackets')
    this.fail(`Unexpected character "${c}" in brackets`)
  }

  parseInt(): number | undefined {
    const m = /^-?\d+/.exec(this.src.slice(this.pos))
    if (!m) return undefined
    this.pos += m[0].length
    const n = Number(m[0])
    if (!Number.isSafeInteger(n)) this.fail('Index is too large', this.pos - m[0].length)
    return n
  }

  parseIndexOrSlice(): Selector {
    const first = this.parseInt()
    this.skipWs()
    if (this.peek() !== ':') {
      if (first === undefined) this.fail('Invalid index')
      return { type: 'index', index: first }
    }
    this.pos++
    this.skipWs()
    const end = this.parseInt()
    this.skipWs()
    let step: number | undefined
    if (this.peek() === ':') {
      this.pos++
      this.skipWs()
      step = this.parseInt()
      this.skipWs()
    }
    return { type: 'slice', start: first, end, step: step ?? 1 }
  }

  parseString(): string {
    const quote = this.peek()
    const start = this.pos
    this.pos++
    let out = ''
    while (this.pos < this.src.length) {
      const c = this.src[this.pos]
      if (c === quote) {
        this.pos++
        return out
      }
      if (c === '\\') {
        const n = this.src[this.pos + 1]
        if (n === undefined) break
        const map: Record<string, string> = { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f' }
        if (n === 'u') {
          const hex = this.src.slice(this.pos + 2, this.pos + 6)
          if (!/^[0-9a-fA-F]{4}$/.test(hex)) this.fail('Invalid \\u escape')
          out += String.fromCharCode(parseInt(hex, 16))
          this.pos += 6
          continue
        }
        out += map[n] ?? n
        this.pos += 2
        continue
      }
      out += c
      this.pos++
    }
    return this.fail('Unterminated string', start)
  }

  // ----- filter expressions -----

  enter(): void {
    if (++this.depth > 50) this.fail('Filter expression is nested too deeply')
  }

  parseOr(): FilterExpr {
    this.enter()
    let left = this.parseAnd()
    for (;;) {
      this.skipWs()
      if (this.peek() === '|' && this.peek(1) === '|') {
        this.pos += 2
        left = { type: 'or', left, right: this.parseAnd() }
      } else break
    }
    this.depth--
    return left
  }

  parseAnd(): FilterExpr {
    let left = this.parseUnary()
    for (;;) {
      this.skipWs()
      if (this.peek() === '&' && this.peek(1) === '&') {
        this.pos += 2
        left = { type: 'and', left, right: this.parseUnary() }
      } else break
    }
    return left
  }

  parseUnary(): FilterExpr {
    this.skipWs()
    if (this.peek() === '!' && this.peek(1) !== '=') {
      this.pos++
      this.enter()
      const operand = this.parseUnary()
      this.depth--
      return { type: 'not', operand }
    }
    if (this.peek() === '(') {
      this.pos++
      const inner = this.parseOr()
      this.skipWs()
      if (this.peek() !== ')') this.fail('Missing closing ")"')
      this.pos++
      return inner
    }
    return this.parseComparison()
  }

  parseComparison(): FilterExpr {
    const left = this.parseOperand()
    this.skipWs()
    const m = /^(==|!=|<=|>=|<|>)/.exec(this.src.slice(this.pos))
    if (!m) {
      if (left.type === 'path') return { type: 'exists', path: left.path }
      return { type: 'value', operand: left }
    }
    this.pos += m[0].length
    this.skipWs()
    const right = this.parseOperand()
    return { type: 'compare', op: m[0] as CompareOp, left, right }
  }

  parseOperand(): Operand {
    this.skipWs()
    const c = this.peek()
    if (c === '@' || c === '$') return { type: 'path', path: this.parsePath() }
    if (c === "'" || c === '"') return { type: 'literal', value: this.parseString() }
    const num = /^-?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(this.src.slice(this.pos))
    if (num) {
      this.pos += num[0].length
      return { type: 'literal', value: Number(num[0]) }
    }
    const word = /^[A-Za-z]+/.exec(this.src.slice(this.pos))
    if (word) {
      const w = word[0]
      if (w === 'true' || w === 'false' || w === 'null') {
        this.pos += w.length
        return { type: 'literal', value: w === 'null' ? null : w === 'true' }
      }
      this.fail(`Unknown word "${w}" (use @.key for fields and quote strings)`)
    }
    if (this.atEnd()) this.fail('Unexpected end of filter expression')
    return this.fail(`Unexpected character "${c}" in filter`)
  }
}

// ---------------------------------------------------------------------------
// Evaluation
// ---------------------------------------------------------------------------

class LimitError extends Error {}

interface Context {
  root: JsonValue
  steps: number
}

type Node = { path: string; value: JsonValue }

const IDENTIFIER = /^[A-Za-z_$][A-Za-z0-9_$]*$/

function childPath(parent: string, key: string | number): string {
  if (typeof key === 'number') return `${parent}[${key}]`
  if (IDENTIFIER.test(key)) return `${parent}.${key}`
  return `${parent}['${key.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}']`
}

function isContainer(v: JsonValue): v is JsonValue[] | { [key: string]: JsonValue } {
  return typeof v === 'object' && v !== null
}

function hasOwn(obj: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(obj, key)
}

function tick(ctx: Context, cost = 1): void {
  ctx.steps += cost
  if (ctx.steps > MAX_STEPS) throw new LimitError(`Query too expensive: stopped after ${MAX_STEPS} steps`)
}

function children(node: Node): Node[] {
  const v = node.value
  if (Array.isArray(v)) return v.map((value, i) => ({ path: childPath(node.path, i), value }))
  if (isContainer(v)) return Object.keys(v).map(k => ({ path: childPath(node.path, k), value: v[k] }))
  return []
}

function sliceIndices(len: number, start: number | undefined, end: number | undefined, step: number): number[] {
  if (step === 0) return []
  const norm = (n: number) => (n < 0 ? len + n : n)
  const out: number[] = []
  if (step > 0) {
    const lo = Math.min(Math.max(start === undefined ? 0 : norm(start), 0), len)
    const hi = Math.min(Math.max(end === undefined ? len : norm(end), 0), len)
    for (let i = lo; i < hi; i += step) out.push(i)
  } else {
    const lo = Math.min(Math.max(start === undefined ? len - 1 : norm(start), -1), len - 1)
    const hi = Math.min(Math.max(end === undefined ? -1 : norm(end), -1), len - 1)
    for (let i = lo; i > hi; i += step) out.push(i)
  }
  return out
}

function applySelector(node: Node, sel: Selector, ctx: Context, depth: number): Node[] {
  const v = node.value
  switch (sel.type) {
    case 'name':
      if (isContainer(v) && !Array.isArray(v) && hasOwn(v, sel.name)) {
        return [{ path: childPath(node.path, sel.name), value: v[sel.name] }]
      }
      return []
    case 'index': {
      if (!Array.isArray(v)) return []
      const i = sel.index < 0 ? v.length + sel.index : sel.index
      return i >= 0 && i < v.length ? [{ path: childPath(node.path, i), value: v[i] }] : []
    }
    case 'wildcard': {
      const all = children(node)
      tick(ctx, all.length)
      return all
    }
    case 'slice': {
      if (!Array.isArray(v)) return []
      const idx = sliceIndices(v.length, sel.start, sel.end, sel.step)
      tick(ctx, idx.length)
      return idx.map(i => ({
        path: childPath(node.path, i),
        value: v[i],
      }))
    }
    case 'filter': {
      const all = children(node)
      tick(ctx, all.length)
      return all.filter(child => {
        return truthy(evalFilter(sel.expr, child, ctx, depth))
      })
    }
  }
}

/** All descendants of a node (including itself), parents before children. */
function collectDescendants(node: Node, ctx: Context, depth: number, out: Node[]): void {
  if (depth > MAX_DEPTH) throw new LimitError(`Document is nested deeper than ${MAX_DEPTH} levels`)
  tick(ctx)
  out.push(node)
  for (const child of children(node)) collectDescendants(child, ctx, depth + 1, out)
}

function evalSegments(start: Node, segments: Segment[], ctx: Context, depth: number): Node[] {
  let current: Node[] = [start]
  for (const seg of segments) {
    const next: Node[] = []
    for (const node of current) {
      const targets: Node[] = []
      if (seg.recursive) collectDescendants(node, ctx, 0, targets)
      else targets.push(node)
      for (const target of targets) {
        tick(ctx)
        for (const sel of seg.selectors) {
          for (const hit of applySelector(target, sel, ctx, depth)) {
            next.push(hit)
            if (next.length > MAX_RESULTS * 4) throw new LimitError('Too many intermediate results')
          }
        }
      }
    }
    current = next
  }
  return current
}

// ----- filters -----

type Resolved = Literal | JsonValue | undefined

function truthy(v: Resolved | boolean): boolean {
  return v !== undefined && v !== false && v !== null && v !== 0 && v !== ''
}

function resolveOperand(op: Operand, current: Node, ctx: Context, depth: number): Resolved {
  if (op.type === 'literal') return op.value
  const base: Node = op.path.root === '@' ? current : { path: '$', value: ctx.root }
  const hits = evalSegments(base, op.path.segments, ctx, depth + 1)
  return hits.length > 0 ? hits[0].value : undefined
}

function compare(op: CompareOp, a: Resolved, b: Resolved): boolean {
  if (op === '==') return deepEqual(a, b)
  if (op === '!=') return !deepEqual(a, b)
  let result: number
  if (typeof a === 'number' && typeof b === 'number') result = a - b
  else if (typeof a === 'string' && typeof b === 'string') result = a < b ? -1 : a > b ? 1 : 0
  else return false // ordering only makes sense between two numbers or two strings
  if (Number.isNaN(result)) return false
  switch (op) {
    case '<':
      return result < 0
    case '<=':
      return result <= 0
    case '>':
      return result > 0
    default:
      return result >= 0
  }
}

function deepEqual(a: Resolved, b: Resolved): boolean {
  if (a === b) return true
  if (a === undefined || b === undefined) return false
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false
  if (Array.isArray(a) !== Array.isArray(b)) return false
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((x, i) => deepEqual(x, b[i]))
  }
  const ka = Object.keys(a)
  const kb = Object.keys(b)
  return (
    ka.length === kb.length &&
    ka.every(k => hasOwn(b, k) && deepEqual((a as Record<string, JsonValue>)[k], (b as Record<string, JsonValue>)[k]))
  )
}

function evalFilter(expr: FilterExpr, current: Node, ctx: Context, depth: number): boolean {
  tick(ctx)
  if (depth > MAX_DEPTH) throw new LimitError('Filter nesting is too deep')
  switch (expr.type) {
    case 'or':
      return evalFilter(expr.left, current, ctx, depth) || evalFilter(expr.right, current, ctx, depth)
    case 'and':
      return evalFilter(expr.left, current, ctx, depth) && evalFilter(expr.right, current, ctx, depth)
    case 'not':
      return !evalFilter(expr.operand, current, ctx, depth)
    case 'compare':
      return compare(
        expr.op,
        resolveOperand(expr.left, current, ctx, depth),
        resolveOperand(expr.right, current, ctx, depth),
      )
    case 'exists': {
      const base: Node = expr.path.root === '@' ? current : { path: '$', value: ctx.root }
      return evalSegments(base, expr.path.segments, ctx, depth + 1).length > 0
    }
    case 'value':
      return truthy(resolveOperand(expr.operand, current, ctx, depth))
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/** Evaluates a JSONPath expression against an already-parsed JSON value. */
export function queryJsonPath(data: JsonValue, expression: string): JsonPathResult {
  if (!expression.trim()) return { ok: false, error: 'Enter a JSONPath expression, e.g. $.store.book[*].title' }
  if (expression.length > MAX_EXPRESSION_LENGTH) {
    return { ok: false, error: `Expression is longer than ${MAX_EXPRESSION_LENGTH} characters.` }
  }
  let parsed: ParsedPath
  try {
    parsed = new Parser(expression).parseTopLevel()
  } catch (err) {
    if (err instanceof JsonPathError) return { ok: false, error: `Invalid JSONPath: ${err.message}` }
    throw err
  }
  const ctx: Context = { root: data, steps: 0 }
  try {
    const hits = evalSegments({ path: '$', value: data }, parsed.segments, ctx, 0)
    const truncated = hits.length > MAX_RESULTS
    return {
      ok: true,
      matches: hits.slice(0, MAX_RESULTS).map(h => ({ path: h.path, value: h.value })),
      truncated,
    }
  } catch (err) {
    if (err instanceof LimitError) return { ok: false, error: err.message }
    throw err
  }
}

/** Parses JSON text, then evaluates the expression against it. */
export function queryJsonPathText(jsonText: string, expression: string): JsonPathResult {
  if (!jsonText.trim()) return { ok: false, error: 'Enter some JSON.' }
  let data: JsonValue
  try {
    data = JSON.parse(jsonText) as JsonValue
  } catch (err) {
    return { ok: false, error: `Invalid JSON: ${err instanceof Error ? err.message : 'could not parse input'}` }
  }
  return queryJsonPath(data, expression)
}

// ---------------------------------------------------------------------------
// Helpers for the tester UI (additive; the engine above is unchanged)
// ---------------------------------------------------------------------------

export type JsonInputCheck =
  | { ok: true; value: JsonValue }
  | { ok: false; message: string; line?: number; column?: number; offset?: number }

/** Converts a 1-based line and column to a 0-based character offset, clamped to the text. */
export function lineColumnToOffset(text: string, line: number, column: number): number {
  let offset = 0
  for (let l = 1; l < line; l++) {
    const next = text.indexOf('\n', offset)
    if (next === -1) return text.length
    offset = next + 1
  }
  return Math.min(offset + Math.max(column - 1, 0), text.length)
}

/**
 * Some engines only quote a snippet (`Unexpected token 'o', ..."b": oops\n}" is not valid JSON`)
 * with no position. Best effort: find the snippet in the text and the first unexpected character
 * outside a string literal. Returns undefined when it cannot be located.
 */
function offsetFromTokenMessage(text: string, raw: string): number | undefined {
  const m = /^Unexpected token '(.)', (\.\.\.)?"([\s\S]*?)"(\.\.\.)? is not valid JSON$/.exec(raw)
  if (!m) return undefined
  const [, token, leading, snippet] = m
  const at = text.indexOf(snippet)
  if (at === -1) return undefined
  if (leading) return Math.min(at + 10, text.length)
  let inString = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (inString) {
      if (c === '\\') i++
      else if (c === '"') inString = false
    } else if (c === token && i >= at) return i
    else if (c === '"') inString = true
  }
  return undefined
}

/** Parses JSON text and, when it is invalid, reports where the parser gave up. */
export function checkJsonInput(text: string): JsonInputCheck {
  try {
    return { ok: true, value: JSON.parse(text) as JsonValue }
  } catch (err) {
    const raw = err instanceof Error ? err.message : 'could not parse input'
    const lineColumn = /line (\d+) column (\d+)/.exec(raw)
    const position = /position (\d+)/.exec(raw)
    let offset: number | undefined
    if (lineColumn) offset = lineColumnToOffset(text, Number(lineColumn[1]), Number(lineColumn[2]))
    else if (position) offset = Math.min(Number(position[1]), text.length)
    else if (/end of JSON input/i.test(raw)) offset = text.length
    else offset = offsetFromTokenMessage(text, raw)
    if (offset === undefined) return { ok: false, message: raw }
    const before = text.slice(0, offset)
    const line = before.split('\n').length
    const column = offset - (before.lastIndexOf('\n') + 1) + 1
    return { ok: false, message: raw, line, column, offset }
  }
}

/** Reads the character position out of an `Invalid JSONPath: ... (at position N)` message. */
export function jsonPathErrorPosition(error: string): number | undefined {
  const m = /\(at position (\d+)\)$/.exec(error)
  return m ? Number(m[1]) : undefined
}

export interface CheatSheetEntry {
  syntax: string
  description: string
  /** A working expression against {@link CHEAT_SHEET_DOCUMENT}. */
  example: string
  /** Number of matches `example` yields there; asserted by the unit tests. */
  expectedMatches: number
}

/** The document every cheat-sheet example runs against (also the tool's sample data). */
export const CHEAT_SHEET_DOCUMENT = `{
  "store": {
    "book": [
      { "category": "reference", "author": "Nigel Rees", "title": "Sayings of the Century", "price": 8.95 },
      { "category": "fiction", "author": "Evelyn Waugh", "title": "Sword of Honour", "price": 12.99 },
      { "category": "fiction", "author": "Herman Melville", "title": "Moby Dick", "isbn": "0-553-21311-3", "price": 8.99 }
    ],
    "bicycle": { "color": "red", "price": 19.95 }
  }
}`

/** Only syntax the engine really supports; each entry is evaluated in the unit tests. */
export const JSONPATH_CHEAT_SHEET: CheatSheetEntry[] = [
  { syntax: '$', description: 'The root of the document', example: '$', expectedMatches: 1 },
  { syntax: '.key', description: 'Child by name', example: '$.store.bicycle.color', expectedMatches: 1 },
  { syntax: "['key']", description: 'Child by quoted name (for spaces or symbols)', example: "$['store']['bicycle']", expectedMatches: 1 },
  { syntax: '[n]', description: 'Array element by index', example: '$.store.book[0].title', expectedMatches: 1 },
  { syntax: '[-n]', description: 'Array element counted from the end', example: '$.store.book[-1].title', expectedMatches: 1 },
  { syntax: '[*] or .*', description: 'Every element or every value of an object', example: '$.store.book[*].author', expectedMatches: 3 },
  { syntax: '..', description: 'Recursive descent: search at any depth', example: '$..price', expectedMatches: 4 },
  { syntax: '[start:end]', description: 'Array slice, end excluded', example: '$.store.book[0:2].title', expectedMatches: 2 },
  { syntax: '[start:end:step]', description: 'Slice with a step (negative reverses)', example: '$.store.book[::-1].title', expectedMatches: 3 },
  { syntax: '[a,b]', description: 'Union of indexes or names', example: "$.store.bicycle['color','price']", expectedMatches: 2 },
  { syntax: '[?(@.key)]', description: 'Filter: keep items that have the key', example: '$.store.book[?(@.isbn)].title', expectedMatches: 1 },
  { syntax: '== != < <= > >=', description: 'Filter comparisons (numbers or strings, no type coercion)', example: '$.store.book[?(@.price < 10)].title', expectedMatches: 2 },
  { syntax: '&& || !', description: 'Combine filter conditions, with ( ) for grouping', example: "$.store.book[?(@.category == 'fiction' && !@.isbn)].title", expectedMatches: 1 },
  { syntax: '$ in a filter', description: 'Compare against a value elsewhere in the document', example: '$.store.book[?(@.price < $.store.bicycle.price)].title', expectedMatches: 3 },
]
