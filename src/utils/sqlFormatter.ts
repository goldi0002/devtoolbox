/**
 * SQL formatter and minifier.
 *
 * A small tokenizer splits the text into strings, quoted identifiers, comments, words and so on, and the
 * formatter only ever changes whitespace and the case of keywords. Anything inside a string literal, a
 * quoted identifier, a dollar-quoted body or a comment is copied byte for byte. It is not a SQL parser:
 * it does not validate the query and it does not know any one dialect.
 */

export type KeywordCase = 'upper' | 'lower' | 'preserve'

export interface FormatOptions {
  keywordCase: KeywordCase
  /** Spaces per indent level (ignored when useTabs is true). */
  indentSize: number
  useTabs: boolean
  /** Put AND / OR of WHERE, HAVING and ON conditions on their own lines. */
  breakLogic: boolean
}

export const DEFAULT_FORMAT_OPTIONS: FormatOptions = {
  keywordCase: 'upper',
  indentSize: 2,
  useTabs: false,
  breakLogic: true,
}

/** Inputs above this many characters are not processed, so a huge paste cannot freeze the tab. */
export const MAX_SQL_CHARS = 1_000_000

export interface SqlResult {
  text: string
  /** Lines in the output (0 when empty). */
  lines: number
  statements: number
  /** Problems worth showing, such as an unterminated string. The output is still produced. */
  warnings: string[]
  /** True when the input was over MAX_SQL_CHARS and nothing was done. */
  tooLarge: boolean
  /** True when the safety check failed and the input was returned untouched. */
  unchanged: boolean
}

// ---------------------------------------------------------------------------------------------
// Tokenizer
// ---------------------------------------------------------------------------------------------

export type TokenType =
  | 'lineComment'
  | 'blockComment'
  | 'string'
  | 'quoted'
  | 'dollar'
  | 'number'
  | 'word'
  | 'param'
  | 'op'
  | 'punct'

export interface SqlToken {
  type: TokenType
  text: string
  /** Text to print: the keyword with the requested case applied, otherwise the same as text. */
  out: string
  /** Whitespace (or a removed comment) came before this token in the source. */
  space: boolean
  /** Comments only: the comment starts its own line in the source. */
  ownLine: boolean
  unterminated: boolean
}

const OPERATORS = [
  '->>', '#>>', '!~*', '<->',
  '<>', '!=', '<=', '>=', '||', '::', '->', '#>', '&&', '@>', '<@', '==', ':=', '>>', '<<', '!~', '~*', '~~',
]
const SINGLE_OPS = '+-*/%<>=!~|&^#@?:'
const WORD_START = /[A-Za-z_\u0080-￿]/
const WORD_PART = /[\w$\u0080-￿]/
const STRING_PREFIX = /^(e|n|b|x|u&)$/i

export function tokenizeSql(sql: string): SqlToken[] {
  const tokens: SqlToken[] = []
  const n = sql.length
  let i = 0
  let space = false
  let newline = true // start of input counts as a line start

  const push = (type: TokenType, text: string, unterminated = false) => {
    tokens.push({ type, text, out: text, space, ownLine: newline, unterminated })
    space = false
    newline = false
  }

  while (i < n) {
    const c = sql[i]

    if (c === ' ' || c === '\t' || c === '\n' || c === '\r' || c === '\f' || c === '\v' || c === ' ') {
      space = true
      if (c === '\n') newline = true
      i++
      continue
    }

    if (c === '-' && sql[i + 1] === '-') {
      let j = i
      while (j < n && sql[j] !== '\n') j++
      push('lineComment', sql.slice(i, j).replace(/\r$/, ''))
      newline = false
      i = j
      continue
    }

    if (c === '/' && sql[i + 1] === '*') {
      const end = sql.indexOf('*/', i + 2)
      const j = end === -1 ? n : end + 2
      const text = sql.slice(i, j)
      push('blockComment', text, end === -1)
      // A comment that spans lines keeps the "own line" state of what follows from its last newline.
      newline = false
      i = j
      continue
    }

    if (c === "'" || ((c === 'e' || c === 'E') && sql[i + 1] === "'")) {
      const backslash = c !== "'"
      let j = i + (backslash ? 2 : 1)
      let closed = false
      while (j < n) {
        if (backslash && sql[j] === '\\') {
          j += 2
          continue
        }
        if (sql[j] === "'") {
          if (sql[j + 1] === "'") {
            j += 2
            continue
          }
          j++
          closed = true
          break
        }
        j++
      }
      push('string', sql.slice(i, Math.min(j, n)), !closed)
      i = Math.min(j, n)
      continue
    }

    if (c === '"' || c === '`') {
      let j = i + 1
      let closed = false
      while (j < n) {
        if (sql[j] === c) {
          if (sql[j + 1] === c) {
            j += 2
            continue
          }
          j++
          closed = true
          break
        }
        j++
      }
      push('quoted', sql.slice(i, Math.min(j, n)), !closed)
      i = Math.min(j, n)
      continue
    }

    if (c === '[') {
      const m = /^\[[^\]\n[]*\]/.exec(sql.slice(i, i + 258))
      if (m) {
        push('quoted', m[0])
        i += m[0].length
        continue
      }
    }

    if (c === '$') {
      const tag = /^\$([A-Za-z_][\w]*)?\$/.exec(sql.slice(i, i + 80))
      if (tag) {
        const end = sql.indexOf(tag[0], i + tag[0].length)
        const j = end === -1 ? n : end + tag[0].length
        push('dollar', sql.slice(i, j), end === -1)
        i = j
        continue
      }
      const p = /^\$\d+/.exec(sql.slice(i, i + 12))
      if (p) {
        push('param', p[0])
        i += p[0].length
        continue
      }
    }

    if (c >= '0' && c <= '9') {
      const m = /^\d[\d_]*(\.\d+)?([eE][+-]?\d+)?|^0[xX][0-9a-fA-F]+/.exec(sql.slice(i, i + 64))
      const text = m ? m[0] : c
      // Trailing identifier characters (1st_col) stay in one token so they are not split.
      let j = i + text.length
      while (j < n && WORD_PART.test(sql[j])) j++
      push('number', sql.slice(i, j))
      i = j
      continue
    }

    if (WORD_START.test(c)) {
      let j = i + 1
      while (j < n && WORD_PART.test(sql[j])) j++
      const word = sql.slice(i, j)
      // N'..', B'..', X'..' string prefixes are part of the literal.
      if (sql[j] === "'" && STRING_PREFIX.test(word) && !/^e$/i.test(word)) {
        let k = j + 1
        let closed = false
        while (k < n) {
          if (sql[k] === "'") {
            if (sql[k + 1] === "'") {
              k += 2
              continue
            }
            k++
            closed = true
            break
          }
          k++
        }
        push('string', sql.slice(i, Math.min(k, n)), !closed)
        i = Math.min(k, n)
        continue
      }
      push('word', word)
      i = j
      continue
    }

    if ((c === ':' || c === '@') && sql[i - 1] !== ':') {
      const m = /^(:|@@?)[A-Za-z_][\w]*/.exec(sql.slice(i, i + 130))
      if (m && !(c === ':' && sql[i + 1] === ':')) {
        push('param', m[0])
        i += m[0].length
        continue
      }
    }

    const three = sql.slice(i, i + 3)
    const two = sql.slice(i, i + 2)
    const op = OPERATORS.find((o) => (o.length === 3 ? three === o : two === o))
    if (op) {
      push('op', op)
      i += op.length
      continue
    }
    if (SINGLE_OPS.includes(c)) {
      push('op', c)
      i++
      continue
    }

    push('punct', c)
    i++
  }
  return tokens
}

const isComment = (t: SqlToken) => t.type === 'lineComment' || t.type === 'blockComment'
const LITERAL_TYPES: TokenType[] = ['string', 'quoted', 'dollar']

/** Every string literal, quoted identifier and dollar-quoted body of the text, in order. */
export function extractLiterals(sql: string): string[] {
  return tokenizeSql(sql)
    .filter((t) => LITERAL_TYPES.includes(t.type))
    .map((t) => t.text)
}

/** What must survive formatting: every token except comments and spacing, with keywords compared case-insensitively. */
function fingerprint(tokens: SqlToken[], withComments: boolean): string {
  const parts: string[] = []
  for (const t of tokens) {
    if (isComment(t) && !withComments) continue
    if (t.type === 'punct' && t.text === ';') continue
    parts.push(t.type === 'word' ? t.text.toLowerCase() : t.text)
  }
  return parts.join('\u0000')
}

// ---------------------------------------------------------------------------------------------
// Keywords
// ---------------------------------------------------------------------------------------------

const KEYWORDS = new Set(
  (
    'SELECT FROM WHERE JOIN LEFT RIGHT INNER OUTER FULL CROSS NATURAL ON GROUP ORDER BY HAVING LIMIT OFFSET ' +
    'UNION ALL INTERSECT EXCEPT INSERT INTO VALUES UPDATE SET DELETE CREATE ALTER DROP TABLE PRIMARY KEY FOREIGN ' +
    'AS AND OR NOT IN IS NULL LIKE ILIKE BETWEEN EXISTS CASE WHEN THEN ELSE END ASC DESC WITH RECURSIVE DISTINCT ' +
    'RETURNING USING'
  ).split(' '),
)

/** Words that are only keywords right after one of these (so a column called key or by is left alone). */
const NEEDS_PREVIOUS: Record<string, string[]> = {
  BY: ['GROUP', 'ORDER'],
  KEY: ['PRIMARY', 'FOREIGN'],
}

const SPACE_BEFORE_PAREN = new Set(['IN', 'AND', 'OR', 'ON', 'AS', 'VALUES', 'NOT', 'EXISTS', 'WHEN', 'THEN', 'ELSE', 'USING', 'FROM', 'JOIN', 'WHERE', 'HAVING', 'SELECT', 'BETWEEN', 'ANY', 'ALL', 'SOME', 'UNION'])
const COMPARISON = new Set(['=', '<>', '!=', '<', '>', '<=', '>=', '=='])

function applyKeywordCase(tokens: SqlToken[], mode: KeywordCase): void {
  if (mode === 'preserve') return
  const sig = tokens.filter((t) => !isComment(t))
  for (let i = 0; i < sig.length; i++) {
    const t = sig[i]
    if (t.type !== 'word') continue
    const upper = t.text.toUpperCase()
    if (!KEYWORDS.has(upper)) continue
    const prev = sig[i - 1]
    const next = sig[i + 1]
    if (prev && prev.text === '.') continue // table.end
    if (next && next.text === '.') continue // order.id
    if ((upper === 'LEFT' || upper === 'RIGHT') && next && next.text === '(') continue // LEFT(name, 2)
    const needs = NEEDS_PREVIOUS[upper]
    if (needs && !(prev && needs.includes(prev.text.toUpperCase()))) continue
    t.out = mode === 'upper' ? upper : t.text.toLowerCase()
  }
}

// ---------------------------------------------------------------------------------------------
// Formatter
// ---------------------------------------------------------------------------------------------

const JOIN_MODIFIERS = new Set(['natural', 'left', 'right', 'full', 'inner', 'cross', 'outer'])
const LIST_CLAUSES = new Set(['SELECT', 'SET', 'VALUES', 'RETURNING'])

/** How many tokens at index i start a new clause, and its upper-case name (0 when none). */
function clauseStart(toks: SqlToken[], i: number, firstInStatement: boolean): number {
  const t = toks[i]
  if (t.type !== 'word') return 0
  const w = t.text.toLowerCase()
  const next = toks[i + 1]
  const nw = next && next.type === 'word' ? next.text.toLowerCase() : ''
  const prev = toks[i - 1]
  switch (w) {
    case 'select':
    case 'where':
    case 'having':
    case 'limit':
    case 'offset':
    case 'values':
    case 'returning':
    case 'intersect':
    case 'except':
      return 1
    case 'from':
      return prev && prev.type === 'word' && prev.text.toLowerCase() === 'distinct' ? 0 : 1
    case 'set':
      return 1
    case 'union':
      return nw === 'all' ? 2 : 1
    case 'group':
    case 'order':
      return nw === 'by' ? 2 : 0
    case 'insert':
      return nw === 'into' ? 2 : 0
    case 'delete':
      return nw === 'from' ? 2 : 0
    case 'update':
    case 'create':
    case 'alter':
    case 'drop':
    case 'with':
      return firstInStatement ? 1 : 0
    default: {
      if (!JOIN_MODIFIERS.has(w) && w !== 'join') return 0
      let j = i
      while (toks[j] && toks[j].type === 'word' && JOIN_MODIFIERS.has(toks[j].text.toLowerCase())) j++
      if (toks[j] && toks[j].type === 'word' && toks[j].text.toLowerCase() === 'join') return j - i + 1
      return 0
    }
  }
}

interface Clause {
  kw: SqlToken[]
  body: SqlToken[]
}

function findClose(toks: SqlToken[], open: number): number {
  let depth = 0
  for (let i = open; i < toks.length; i++) {
    const t = toks[i]
    if (t.type !== 'punct') continue
    if (t.text === '(') depth++
    else if (t.text === ')' && --depth === 0) return i
  }
  return -1
}

function splitClauses(toks: SqlToken[]): Clause[] {
  const clauses: Clause[] = [{ kw: [], body: [] }]
  let firstSig = true
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i]
    if (t.type === 'punct' && t.text === '(') {
      const close = findClose(toks, i)
      const end = close === -1 ? toks.length : close + 1
      clauses[clauses.length - 1].body.push(...toks.slice(i, end))
      firstSig = false
      i = end - 1
      continue
    }
    const len = isComment(t) ? 0 : clauseStart(toks, i, firstSig)
    if (len > 0) {
      clauses.push({ kw: toks.slice(i, i + len), body: [] })
      i += len - 1
    } else {
      clauses[clauses.length - 1].body.push(t)
    }
    if (!isComment(t)) firstSig = false
  }
  return clauses.filter((c) => c.kw.length > 0 || c.body.length > 0)
}

interface Item {
  tokens: SqlToken[]
  /** Same-line comments that followed the comma in the source. */
  trail: SqlToken[]
}

/** Split at commas that are not inside parentheses. */
function splitItems(toks: SqlToken[]): Item[] {
  const items: Item[] = []
  let cur: SqlToken[] = []
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i]
    if (t.type === 'punct' && t.text === '(') {
      const close = findClose(toks, i)
      const end = close === -1 ? toks.length : close + 1
      cur.push(...toks.slice(i, end))
      i = end - 1
      continue
    }
    if (t.type === 'punct' && t.text === ',') {
      const trail: SqlToken[] = []
      while (toks[i + 1] && toks[i + 1].type === 'lineComment' && !toks[i + 1].ownLine) trail.push(toks[++i])
      items.push({ tokens: cur, trail })
      cur = []
      continue
    }
    cur.push(t)
  }
  items.push({ tokens: cur, trail: [] })
  return items
}

class Printer {
  private readonly unit: string
  constructor(private readonly opts: FormatOptions) {
    this.unit = opts.useTabs ? '\t' : ' '.repeat(Math.max(1, Math.min(8, Math.round(opts.indentSize))))
  }

  ind(level: number): string {
    return this.unit.repeat(Math.max(0, level))
  }

  /** Format the tokens of one statement (without its semicolon) into lines at the given level. */
  statement(toks: SqlToken[], level: number): string[] {
    const lines: string[] = []
    for (const clause of splitClauses(toks)) lines.push(...this.clause(clause, level))
    return lines
  }

  private clause(c: Clause, level: number): string[] {
    const kw = c.kw.map((t) => t.out).join(' ')
    const name = c.kw.length ? c.kw[0].text.toUpperCase() : ''
    let body = c.body
    let head = kw

    if (!c.kw.length) {
      // Text before the first clause keyword (usually comments).
      const text = this.inline(body, level, 'none')
      return text ? text.split('\n').map((l, i) => (i === 0 ? this.ind(level) + l : l)) : []
    }

    if (name === 'SELECT') {
      // DISTINCT / ALL stay on the SELECT line.
      let k = 0
      while (body[k] && isComment(body[k])) k++
      if (body[k] && body[k].type === 'word' && /^(distinct|all)$/i.test(body[k].text)) {
        head += ' ' + body[k].out
        body = [...body.slice(0, k), ...body.slice(k + 1)]
      }
    }

    if (LIST_CLAUSES.has(name)) {
      const items = splitItems(body).filter((it) => it.tokens.length > 0 || it.trail.length > 0)
      if (items.length > 1) {
        const out = [this.ind(level) + head]
        items.forEach((it, idx) => {
          const comma = idx < items.length - 1 ? ',' : ''
          const text = this.inline(it.tokens, level + 1, 'none')
          const trail = it.trail.map((t) => ' ' + t.text).join('')
          const lines = text.split('\n')
          if (lines.length > 1 && /--[^\n]*$/.test(lines[lines.length - 1]) && comma) {
            // A trailing line comment of the item itself would swallow the comma.
            lines[lines.length - 1] += '\n' + this.ind(level + 1) + comma
            out.push(this.ind(level + 1) + lines.join('\n') + trail)
          } else if (/--[^\n]*$/.test(lines[lines.length - 1]) && comma) {
            out.push(this.ind(level + 1) + text + '\n' + this.ind(level + 1) + comma + trail)
          } else {
            out.push(this.ind(level + 1) + text + comma + trail)
          }
        })
        return out.join('\n').split('\n')
      }
    }

    const mode = name === 'WHERE' || name === 'HAVING' ? 'all' : /JOIN$/.test(kw.toUpperCase()) ? 'afterOn' : name === 'CREATE' ? 'create' : 'none'
    const text = this.inline(body, level, mode)
    const first = this.ind(level) + head + (text ? ' ' + text : '')
    return first.split('\n')
  }

  /**
   * Render tokens on one logical line. Subqueries become indented blocks, and with mode 'all' / 'afterOn'
   * the AND / OR operators start new lines. The result may contain newlines; later lines carry their own indent.
   */
  private inline(toks: SqlToken[], level: number, mode: 'none' | 'all' | 'afterOn' | 'create' | 'nested'): string {
    let out = ''
    let cur = level
    let fresh = true // nothing printed on this line yet
    let pendingNl = false
    let prev: SqlToken | null = null
    let between = false
    let seenOn = false

    const emit = (text: string, tok: SqlToken, firstChar: SqlToken) => {
      if (pendingNl) {
        out += '\n' + this.ind(cur)
        fresh = true
        pendingNl = false
      }
      if (!fresh && prev) {
        const t = firstChar
        let space: boolean
        if (t.text === ',' || t.text === ';') space = false
        else if (prev.text === ',') space = true
        else if (t.text === '(' && prev.type === 'word' && SPACE_BEFORE_PAREN.has(prev.out.toUpperCase())) space = true
        else if (COMPARISON.has(t.text) || COMPARISON.has(prev.text)) space = true
        else space = tok.space
        if (space) out += ' '
      }
      out += text
      fresh = false
      prev = tok
    }

    for (let i = 0; i < toks.length; i++) {
      const t = toks[i]

      if (isComment(t)) {
        emit(t.text, t, t)
        if (t.type === 'lineComment') pendingNl = true
        continue
      }

      if (t.type === 'punct' && t.text === '(') {
        const close = findClose(toks, i)
        const end = close === -1 ? toks.length : close
        const inner = toks.slice(i + 1, end)
        const closer = close === -1 ? '' : ')'
        let k = 0
        while (inner[k] && isComment(inner[k])) k++
        const lead = inner[k]
        const isSub = lead && lead.type === 'word' && /^(select|with)$/i.test(lead.text)
        let body: string
        if (isSub) {
          if (pendingNl) {
            out += '\n' + this.ind(cur)
            fresh = true
            pendingNl = false
          }
          const lines = this.statement(inner, cur + 1)
          body = '(\n' + lines.join('\n') + '\n' + this.ind(cur) + closer
        } else if (mode === 'create' && splitItems(inner).length > 1) {
          const items = splitItems(inner)
          const rendered = items.map((it, idx) => {
            const comma = idx < items.length - 1 ? ',' : ''
            const trail = it.trail.map((x) => ' ' + x.text).join('')
            const text = this.inline(it.tokens, cur + 1, 'nested')
            return /--[^\n]*$/.test(text) && comma
              ? this.ind(cur + 1) + text + '\n' + this.ind(cur + 1) + comma + trail
              : this.ind(cur + 1) + text + comma + trail
          })
          body = '(\n' + rendered.join('\n') + '\n' + this.ind(cur) + closer
        } else {
          const text = this.inline(inner, cur, 'nested')
          body = '(' + text + (/--[^\n]*$/.test(text) ? '\n' + this.ind(cur) : '') + closer
        }
        emit(body, t, t)
        // The closing parenthesis is part of the group, so for spacing purposes it is the previous token.
        prev = { ...t, text: closer || '(', type: 'punct', out: closer || '(' }
        i = close === -1 ? toks.length : close
        continue
      }

      if (t.type === 'word') {
        const w = t.text.toUpperCase()
        if (w === 'ON') seenOn = true
        if (w === 'BETWEEN') between = true
        if ((w === 'AND' || w === 'OR') && this.opts.breakLogic && (mode === 'all' || (mode === 'afterOn' && seenOn))) {
          if (w === 'AND' && between) {
            between = false
          } else {
            if (!pendingNl && !fresh) out += '\n' + this.ind(level + 1)
            else if (pendingNl) out += '\n' + this.ind(level + 1)
            pendingNl = false
            fresh = true
            cur = level + 1
          }
        }
      }

      emit(t.out, t, t)
    }
    return out
  }
}

function splitStatements(toks: SqlToken[]): { toks: SqlToken[]; semicolon: boolean }[] {
  const out: { toks: SqlToken[]; semicolon: boolean }[] = []
  let cur: SqlToken[] = []
  let depth = 0
  for (const t of toks) {
    if (t.type === 'punct') {
      if (t.text === '(') depth++
      else if (t.text === ')') depth = Math.max(0, depth - 1)
      else if (t.text === ';' && depth === 0) {
        out.push({ toks: cur, semicolon: true })
        cur = []
        continue
      }
    }
    cur.push(t)
  }
  if (cur.length) out.push({ toks: cur, semicolon: false })
  return out
}

function collectWarnings(tokens: SqlToken[]): string[] {
  const warnings: string[] = []
  const unterminated = tokens.find((t) => t.unterminated)
  if (unterminated) {
    const what =
      unterminated.type === 'blockComment' ? 'block comment' : unterminated.type === 'string' ? 'string' : unterminated.type === 'dollar' ? 'dollar-quoted string' : 'quoted identifier'
    warnings.push(`Unterminated ${what}: everything after it is treated as part of it and left as written.`)
  }
  let depth = 0
  let unbalanced = false
  for (const t of tokens) {
    if (t.type !== 'punct') continue
    if (t.text === '(') depth++
    else if (t.text === ')') {
      depth--
      if (depth < 0) {
        unbalanced = true
        depth = 0
      }
    }
  }
  if (unbalanced || depth > 0) warnings.push('Unbalanced parentheses: check for a missing "(" or ")".')
  return warnings
}

const EMPTY: SqlResult = { text: '', lines: 0, statements: 0, warnings: [], tooLarge: false, unchanged: false }

function countLines(text: string): number {
  return text ? text.split('\n').length : 0
}

function guard(input: string, output: string, withComments: boolean): boolean {
  return fingerprint(tokenizeSql(input), withComments) === fingerprint(tokenizeSql(output), withComments)
}

export function formatSqlText(sql: string, options: Partial<FormatOptions> = {}): SqlResult {
  const opts = { ...DEFAULT_FORMAT_OPTIONS, ...options }
  if (sql.length > MAX_SQL_CHARS) return { ...EMPTY, tooLarge: true }
  if (!sql.trim()) return EMPTY

  const tokens = tokenizeSql(sql)
  const warnings = collectWarnings(tokens)
  applyKeywordCase(tokens, opts.keywordCase)

  const printer = new Printer(opts)
  const blocks: string[] = []
  let statements = 0
  for (const stmt of splitStatements(tokens)) {
    const hasCode = stmt.toks.some((t) => !isComment(t))
    if (!hasCode && !stmt.semicolon && stmt.toks.length === 0) continue
    if (hasCode || stmt.semicolon) statements += hasCode ? 1 : 0
    const lines = printer.statement(stmt.toks, 0)
    if (stmt.semicolon) {
      if (!lines.length) continue
      const last = lines[lines.length - 1]
      // A line comment would swallow the semicolon, so it goes on its own line.
      if (/--[^\n]*$/.test(last)) lines.push(';')
      else lines[lines.length - 1] = last + ';'
    }
    if (lines.length) blocks.push(lines.join('\n'))
  }

  const text = blocks.join('\n\n')
  if (!guard(sql, text, true)) {
    return {
      text: sql,
      lines: countLines(sql),
      statements,
      warnings: [...warnings, 'The result did not pass the safety check, so the input is shown unchanged.'],
      tooLarge: false,
      unchanged: true,
    }
  }
  return { text, lines: countLines(text), statements, warnings, tooLarge: false, unchanged: false }
}

// Remove comments (except optimizer hints and MySQL conditional comments) and collapse whitespace.
// Strings are never touched.
export function minifySqlText(sql: string): SqlResult {
  if (sql.length > MAX_SQL_CHARS) return { ...EMPTY, tooLarge: true }
  if (!sql.trim()) return EMPTY

  const tokens = tokenizeSql(sql)
  const warnings = collectWarnings(tokens)
  let out = ''
  let pendingSpace = false
  for (const t of tokens) {
    if (isComment(t) && !/^\/\*[+!]/.test(t.text)) {
      pendingSpace = true // never glue the neighbours of a removed comment together
      continue
    }
    if (out && (t.space || pendingSpace)) out += ' '
    pendingSpace = false
    out += t.text
  }
  const text = out.trim()
  const statements = splitStatements(tokens).filter((s) => s.toks.some((t) => !isComment(t))).length
  if (!guard(sql, text, false)) {
    return {
      text: sql,
      lines: countLines(sql),
      statements,
      warnings: [...warnings, 'The result did not pass the safety check, so the input is shown unchanged.'],
      tooLarge: false,
      unchanged: true,
    }
  }
  return { text, lines: countLines(text), statements, warnings, tooLarge: false, unchanged: false }
}

/** Kept for existing callers: format with keyword case on or off and a number of spaces. */
export function formatSql(sql: string, uppercaseKeywords: boolean, indentSize: number): string {
  return formatSqlText(sql, { keywordCase: uppercaseKeywords ? 'upper' : 'preserve', indentSize }).text
}

export function minifySql(sql: string): string {
  return minifySqlText(sql).text
}

export function downloadName(mode: 'format' | 'minify'): string {
  return mode === 'minify' ? 'query.min.sql' : 'query.formatted.sql'
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1048576).toFixed(2)} MB`
}

export const SAMPLE_SQLS = [
  {
    name: 'User Analytics Query',
    sql: `select u.id, u.name, u.email, count(o.id) as total_orders, sum(o.total_amount) as lifetime_value from users u left join orders o on u.id = o.user_id where u.created_at >= '2025-01-01' and u.status = 'active' group by u.id, u.name, u.email having count(o.id) > 2 order by lifetime_value desc limit 50;`
  },
  {
    name: 'Multi-Join Report',
    sql: `select c.name as customer, p.title as product, cat.name as category, sum(oi.quantity) as units, sum(oi.quantity * oi.unit_price) as revenue from customers c inner join orders o on o.customer_id = c.id inner join order_items oi on oi.order_id = o.id inner join products p on p.id = oi.product_id left join categories cat on cat.id = p.category_id where o.status = 'paid' and o.placed_at >= '2025-01-01' group by c.name, p.title, cat.name order by revenue desc limit 25;`
  },
  {
    name: 'Table Creation',
    sql: `create table products (id uuid primary key default gen_random_uuid(), title varchar(255) not null, price numeric(10,2) not null check (price >= 0), stock_quantity integer default 0, created_at timestamp with time zone default now());`
  },
  {
    name: 'CTE & Subquery',
    sql: `with regional as (select region, customer_id, sum(total) as spend from orders where status = 'paid' and note <> 'select * from "x"' group by region, customer_id) select r.region, c.name, r.spend from regional r join customers c on c.id = r.customer_id where r.spend > (select avg(spend) from regional) order by r.region, r.spend desc;`
  },
  {
    name: 'Multiple Statements',
    sql: `insert into users (name, email) values ('Ada', 'ada@example.com'), ('Linus', 'linus@example.com'); update users set active = true, updated_at = now() where email like '%@example.com'; delete from sessions where expires_at < now();`
  },
]
