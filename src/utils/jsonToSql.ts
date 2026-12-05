/**
 * JSON -> SQL (CREATE TABLE + INSERT) generator. Pure and dependency-light so it can be tested in node.
 *
 * Everything here is deterministic text generation: nothing is executed against a database, so
 * the quoting rules below are the only thing standing between odd data and a broken script.
 */
import { analyzeJsonError } from './jsonEngine'
import { inspectJson, stripBom, summarizeWarnings } from './jsonInspect'

export type SqlDialect = 'postgres' | 'mysql' | 'sqlite' | 'sqlserver' | 'oracle'

export const DIALECTS: ReadonlyArray<{ value: SqlDialect; label: string }> = [
  { value: 'postgres', label: 'PostgreSQL' },
  { value: 'mysql', label: 'MySQL' },
  { value: 'sqlite', label: 'SQLite' },
  { value: 'sqlserver', label: 'SQL Server' },
  { value: 'oracle', label: 'Oracle' },
]

export interface SqlOptions {
  dialect: SqlDialect
  tableName: string
  includeCreate: boolean
  includeInsert: boolean
  includeDrop: boolean
  transaction: boolean
  batch: boolean
  /** Lowercase column and table names and replace anything that is not a letter, digit or underscore. */
  normalizeNames: boolean
}

export const DEFAULT_OPTIONS: SqlOptions = {
  dialect: 'postgres',
  tableName: 'users',
  includeCreate: true,
  includeInsert: true,
  includeDrop: true,
  transaction: true,
  batch: true,
  normalizeNames: true,
}

/** Larger input is refused instead of freezing the tab. */
export const MAX_INPUT_BYTES = 5 * 1024 * 1024
/** Rows per multi-row INSERT. SQL Server rejects more than 1000, so one conservative value is used everywhere. */
export const BATCH_SIZE = 500

export type ColumnKind = 'boolean' | 'integer' | 'bigint' | 'float' | 'timestamp' | 'text' | 'longtext' | 'json'

export interface ColumnInfo {
  /** Key as written in the JSON. */
  source: string
  /** Column name used in the SQL (unquoted). */
  name: string
  kind: ColumnKind
  sqlType: string
  /** True when at least one row has null or lacks the key. */
  nullable: boolean
  primaryKey: boolean
  /** Number of rows where the value is neither null nor missing. */
  filled: number
  /** More than one JSON type was seen, so values are stored as text. */
  mixed: boolean
}

export interface SqlStats {
  rows: number
  columns: number
  statements: number
  bytes: number
}

export interface JsonSqlError {
  message: string
  line?: number
  column?: number
  excerpt?: string
  hint?: string
}

export type JsonSqlResult =
  | { ok: 'empty' }
  | { ok: false; error: JsonSqlError }
  | {
      ok: true
      sql: string
      table: string
      columns: ColumnInfo[]
      stats: SqlStats
      notes: string[]
    }

// ---------------------------------------------------------------------------------------------
// Quoting
// ---------------------------------------------------------------------------------------------

/** Quotes an identifier for the dialect, doubling the closing quote character inside it. */
export function quoteIdentifier(name: string, dialect: SqlDialect): string {
  const clean = name.replace(/\0/g, '')
  if (dialect === 'mysql') return `\`${clean.replace(/`/g, '``')}\``
  if (dialect === 'sqlserver') return `[${clean.replace(/]/g, ']]')}]`
  return `"${clean.replace(/"/g, '""')}"`
}

/** Turns a JSON key or table name into a plain snake-case-ish identifier. */
export function normalizeIdentifier(name: string): string {
  const out = name.trim().toLowerCase().replace(/[^\p{L}\p{N}_]/gu, '_')
  return out === '' ? 'col' : out
}

interface LiteralContext {
  nulRemoved: number
}

/**
 * Quotes a string literal. Single quotes are always doubled; MySQL additionally treats the
 * backslash as an escape character by default, so backslashes are doubled there. SQL Server
 * gets the N prefix so non-Latin text survives NVARCHAR columns. NUL characters cannot be
 * stored by PostgreSQL and truncate strings elsewhere, so they are removed (and counted).
 */
export function quoteString(value: string, dialect: SqlDialect, ctx?: LiteralContext): string {
  let text = value
  if (text.includes('\0')) {
    if (ctx) ctx.nulRemoved += text.split('\0').length - 1
    text = text.replace(/\0/g, '')
  }
  if (dialect === 'mysql') text = text.replace(/\\/g, '\\\\')
  text = text.replace(/'/g, "''")
  return `${dialect === 'sqlserver' ? 'N' : ''}'${text}'`
}

// ---------------------------------------------------------------------------------------------
// Type inference
// ---------------------------------------------------------------------------------------------

const TIMESTAMP_RE = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2}):(\d{2})(\.\d+)?(Z|[+-]\d{2}:?\d{2})?$/
const INT32_MAX = 2147483647

/** True for an ISO-8601 date-time that is a real moment (rejects 2026-13-45T00:00:00). */
export function isTimestampString(value: string): boolean {
  const m = TIMESTAMP_RE.exec(value)
  if (!m) return false
  const [, y, mo, d, h, mi, s] = m
  const date = new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi, +s))
  return date.getUTCFullYear() === +y && date.getUTCMonth() === +mo - 1 && date.getUTCDate() === +d && +h < 24 && +mi < 60 && +s < 60
}

type ValueKind = 'boolean' | 'integer' | 'bigint' | 'float' | 'timestamp' | 'string' | 'json'

function valueKind(value: unknown): ValueKind | null {
  if (value === null || value === undefined) return null
  if (typeof value === 'boolean') return 'boolean'
  if (typeof value === 'number') {
    if (!Number.isInteger(value) || Math.abs(value) > Number.MAX_SAFE_INTEGER) return 'float'
    return Math.abs(value) > INT32_MAX ? 'bigint' : 'integer'
  }
  if (typeof value === 'string') return isTimestampString(value) ? 'timestamp' : 'string'
  return 'json'
}

/** Text form used when a column mixes JSON types and has to be stored as text. */
function asText(value: unknown): string {
  if (typeof value === 'string') return value
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

export function sqlTypeFor(kind: ColumnKind, dialect: SqlDialect): string {
  switch (kind) {
    case 'boolean':
      return { postgres: 'BOOLEAN', mysql: 'TINYINT(1)', sqlite: 'INTEGER', sqlserver: 'BIT', oracle: 'NUMBER(1)' }[dialect]
    case 'integer':
      return { postgres: 'INTEGER', mysql: 'INT', sqlite: 'INTEGER', sqlserver: 'INT', oracle: 'NUMBER(10)' }[dialect]
    case 'bigint':
      return { postgres: 'BIGINT', mysql: 'BIGINT', sqlite: 'INTEGER', sqlserver: 'BIGINT', oracle: 'NUMBER(19)' }[dialect]
    case 'float':
      return { postgres: 'DOUBLE PRECISION', mysql: 'DOUBLE', sqlite: 'REAL', sqlserver: 'FLOAT', oracle: 'BINARY_DOUBLE' }[dialect]
    case 'timestamp':
      return { postgres: 'TIMESTAMPTZ', mysql: 'DATETIME(3)', sqlite: 'TEXT', sqlserver: 'DATETIME2(3)', oracle: 'TIMESTAMP(3)' }[dialect]
    case 'text':
      return { postgres: 'VARCHAR(255)', mysql: 'VARCHAR(255)', sqlite: 'TEXT', sqlserver: 'NVARCHAR(255)', oracle: 'VARCHAR2(255)' }[dialect]
    case 'longtext':
      return { postgres: 'TEXT', mysql: 'LONGTEXT', sqlite: 'TEXT', sqlserver: 'NVARCHAR(MAX)', oracle: 'CLOB' }[dialect]
    case 'json':
      return { postgres: 'JSONB', mysql: 'JSON', sqlite: 'TEXT', sqlserver: 'NVARCHAR(MAX)', oracle: 'CLOB' }[dialect]
  }
}

interface ColumnScan {
  source: string
  kinds: Set<ValueKind>
  filled: number
  missing: number
  maxTextLength: number
  seen: Set<string>
  unique: boolean
}

function resolveKind(scan: ColumnScan): { kind: ColumnKind; mixed: boolean } {
  const kinds = scan.kinds
  if (kinds.size === 0) return { kind: 'text', mixed: false }
  if (kinds.size === 1) {
    const only = [...kinds][0]
    if (only === 'string') return { kind: scan.maxTextLength > 255 ? 'longtext' : 'text', mixed: false }
    return { kind: only, mixed: false }
  }
  const numeric = [...kinds].every((k) => k === 'integer' || k === 'bigint' || k === 'float')
  if (numeric) return { kind: kinds.has('float') ? 'float' : 'bigint', mixed: false }
  // Mixed JSON types: keep every value by storing it as text.
  return { kind: scan.maxTextLength > 255 ? 'longtext' : 'text', mixed: true }
}

// ---------------------------------------------------------------------------------------------
// Literals
// ---------------------------------------------------------------------------------------------

/** Timestamp literal. PostgreSQL and SQLite keep the text; the others get a UTC value without a zone suffix. */
function timestampLiteral(value: string, dialect: SqlDialect): string {
  if (dialect === 'postgres' || dialect === 'sqlite') return `'${value.replace(/'/g, "''")}'`
  const m = TIMESTAMP_RE.exec(value)
  if (!m) return quoteString(value, dialect)
  const hasZone = m[8] !== undefined
  let y = m[1], mo = m[2], d = m[3], h = m[4], mi = m[5], s = m[6]
  let frac = m[7] ?? ''
  if (hasZone) {
    const offset = m[8] === 'Z' ? 0 : (m[8][0] === '-' ? -1 : 1) * (Number(m[8].slice(1, 3)) * 60 + Number(m[8].slice(-2)))
    const ms = Date.UTC(+y, +mo - 1, +d, +h, +mi, +s) - offset * 60000
    const iso = new Date(ms).toISOString() // YYYY-MM-DDTHH:MM:SS.mmmZ
    ;[y, mo, d, h, mi, s] = [iso.slice(0, 4), iso.slice(5, 7), iso.slice(8, 10), iso.slice(11, 13), iso.slice(14, 16), iso.slice(17, 19)]
  }
  // Column precision is 3 digits, so extra fractional digits are cut rather than rejected.
  frac = frac ? `.${frac.slice(1, 4)}` : ''
  const text = `${y}-${mo}-${d} ${h}:${mi}:${s}${frac}`
  return dialect === 'oracle' ? `TIMESTAMP '${text}'` : `'${text}'`
}

function literal(value: unknown, column: ColumnInfo, dialect: SqlDialect, ctx: LiteralContext): string {
  if (value === null || value === undefined) return 'NULL'
  switch (column.kind) {
    case 'boolean': {
      const on = value === true
      return dialect === 'postgres' || dialect === 'mysql' ? (on ? 'TRUE' : 'FALSE') : on ? '1' : '0'
    }
    case 'integer':
    case 'bigint':
    case 'float':
      return String(value) === '-0' || Object.is(value, -0) ? '0' : String(value)
    case 'timestamp':
      return timestampLiteral(String(value), dialect)
    default:
      return quoteString(asText(value), dialect, ctx)
  }
}

// ---------------------------------------------------------------------------------------------
// Parsing
// ---------------------------------------------------------------------------------------------

function parseError(text: string): JsonSqlError {
  const detail = analyzeJsonError(text)
  const error: JsonSqlError = {
    message: detail.message.replace(/\s*\((?:line \d+ column \d+)\)\s*$/, ''),
    line: detail.line,
    column: detail.column,
  }
  const excerpt = text.split('\n')[detail.line - 1]
  if (excerpt !== undefined) error.excerpt = excerpt.length > 120 ? `${excerpt.slice(0, 117)}...` : excerpt
  if (/,\s*[}\]]/.test(text)) error.hint = 'JSON does not allow a trailing comma before a closing bracket or brace.'
  else if (/^\s*[{,]\s*'/m.test(text) || /'\s*:/.test(text)) error.hint = 'JSON strings and keys need double quotes, not single quotes.'
  else if (/^\s*\{[\s\S]*\}\s*\n\s*\{/.test(text)) error.hint = 'This looks like several objects in a row. Wrap them in [ ] and separate them with commas.'
  return error
}

function describeType(value: unknown): string {
  if (value === null) return 'null'
  if (Array.isArray(value)) return 'an array'
  return `a ${typeof value}`
}

// ---------------------------------------------------------------------------------------------
// Generation
// ---------------------------------------------------------------------------------------------

const hasOwn = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k)

/** Picks unique names (compared case-insensitively, as most databases do). */
function uniqueNames(sources: string[], normalize: boolean): string[] {
  const used = new Set<string>()
  return sources.map((source) => {
    const base = normalize ? normalizeIdentifier(source) : source.replace(/\0/g, '') || 'col'
    let name = base
    for (let n = 2; used.has(name.toLowerCase()); n++) name = `${base}_${n}`
    used.add(name.toLowerCase())
    return name
  })
}

function utf8Length(text: string): number {
  return new TextEncoder().encode(text).length
}

export function generateSql(rawText: string, options: SqlOptions): JsonSqlResult {
  const { text } = stripBom(rawText)
  if (!text.trim()) return { ok: 'empty' }

  const bytes = utf8Length(text)
  if (bytes > MAX_INPUT_BYTES) {
    return {
      ok: false,
      error: {
        message: `The input is ${(bytes / 1048576).toFixed(1)} MB, above the ${MAX_INPUT_BYTES / 1048576} MB limit this page handles in the browser.`,
        hint: 'Split the array into smaller files and convert them one by one, or load the file with your database client instead.',
      },
    }
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return { ok: false, error: parseError(text) }
  }

  const records: Array<Record<string, unknown>> = []
  if (Array.isArray(parsed)) {
    if (parsed.length === 0) {
      return { ok: false, error: { message: 'The array is empty, so there are no rows to convert.', hint: 'Add at least one object, for example [{ "id": 1 }].' } }
    }
    for (let i = 0; i < parsed.length; i++) {
      const item = parsed[i]
      if (item === null || typeof item !== 'object' || Array.isArray(item)) {
        return {
          ok: false,
          error: {
            message: `Item ${i} of the array is ${describeType(item)}, but every row must be a JSON object.`,
            hint: 'Each row becomes one INSERT, so use an array like [{ "a": 1 }, { "a": 2 }].',
          },
        }
      }
      records.push(item as Record<string, unknown>)
    }
  } else if (parsed !== null && typeof parsed === 'object') {
    records.push(parsed as Record<string, unknown>)
  } else {
    return {
      ok: false,
      error: { message: `The input is ${describeType(parsed)}, but a JSON object or an array of objects is needed.`, hint: 'Example: [{ "id": 1, "name": "Ada" }]' },
    }
  }

  // Pass 1: scan every row so the type of a column reflects all of its values, not just the first.
  const scans = new Map<string, ColumnScan>()
  for (const rec of records) {
    for (const key of Object.keys(rec)) {
      if (!scans.has(key)) {
        scans.set(key, { source: key, kinds: new Set(), filled: 0, missing: 0, maxTextLength: 0, seen: new Set(), unique: true })
      }
    }
  }
  if (scans.size === 0) {
    return { ok: false, error: { message: 'The objects have no keys, so there are no columns to create.', hint: 'Add at least one property, for example { "id": 1 }.' } }
  }
  for (const scan of scans.values()) {
    for (const rec of records) {
      const value = hasOwn(rec, scan.source) ? rec[scan.source] : undefined
      const kind = valueKind(value)
      if (kind === null) {
        scan.missing++
        continue
      }
      scan.filled++
      scan.kinds.add(kind)
      const asString = asText(value)
      if (asString.length > scan.maxTextLength) scan.maxTextLength = asString.length
      if (scan.unique) {
        const id = `${kind}:${asString}`
        if (scan.seen.has(id)) scan.unique = false
        else scan.seen.add(id)
      }
    }
  }

  const notes: string[] = []
  const { dialect } = options
  const scanList = [...scans.values()]
  const names = uniqueNames(
    scanList.map((s) => s.source),
    options.normalizeNames,
  )
  let pkAssigned = false
  const columns: ColumnInfo[] = scanList.map((scan, i) => {
    const { kind, mixed } = resolveKind(scan)
    const nullable = scan.missing > 0 || scan.filled < records.length
    const idLike = names[i].toLowerCase() === 'id'
    const keyable = kind === 'integer' || kind === 'bigint' || kind === 'text'
    let primaryKey = false
    if (idLike && !pkAssigned) {
      if (!keyable) notes.push(`Column "${names[i]}" is not marked PRIMARY KEY because its type (${sqlTypeFor(kind, dialect)}) cannot be a key.`)
      else if (nullable) notes.push(`Column "${names[i]}" is not marked PRIMARY KEY because some rows have no value for it.`)
      else if (!scan.unique) notes.push(`Column "${names[i]}" is not marked PRIMARY KEY because its values are not unique.`)
      else primaryKey = true
      pkAssigned = true
    }
    if (mixed) notes.push(`Column "${names[i]}" holds more than one JSON type, so it is stored as text.`)
    return {
      source: scan.source,
      name: names[i],
      kind,
      sqlType: sqlTypeFor(kind, dialect),
      nullable,
      primaryKey,
      filled: scan.filled,
      mixed,
    }
  })

  const rawTable = options.tableName.trim() || 'records'
  const table = options.normalizeNames ? normalizeIdentifier(rawTable) : rawTable.replace(/\0/g, '')
  const q = (name: string) => quoteIdentifier(name, dialect)
  const tableIdent = q(table)

  const blocks: string[] = []
  let statements = 0

  if (options.transaction && (options.includeCreate || options.includeInsert || options.includeDrop)) {
    // Oracle starts a transaction implicitly, and its dialect has no BEGIN statement.
    if (dialect !== 'oracle') {
      blocks.push(dialect === 'sqlserver' ? 'BEGIN TRANSACTION;' : dialect === 'mysql' ? 'START TRANSACTION;' : 'BEGIN;')
      statements++
    }
  }

  if (options.includeDrop && options.includeCreate) {
    blocks.push(`DROP TABLE IF EXISTS ${tableIdent};`)
    statements++
    if (dialect === 'oracle') notes.push('DROP TABLE IF EXISTS needs Oracle 23ai or newer. On older versions, switch off "DROP TABLE" and drop the table yourself.')
  }

  if (options.includeCreate) {
    const defs = columns.map((c) => `  ${q(c.name)} ${c.sqlType}${c.primaryKey ? ' PRIMARY KEY' : ''}`)
    blocks.push(`CREATE TABLE ${tableIdent} (\n${defs.join(',\n')}\n);`)
    statements++
  }

  const ctx: LiteralContext = { nulRemoved: 0 }
  if (options.includeInsert) {
    const colList = columns.map((c) => q(c.name)).join(', ')
    const rowTuple = (rec: Record<string, unknown>) =>
      `(${columns.map((c) => literal(hasOwn(rec, c.source) ? rec[c.source] : undefined, c, dialect, ctx)).join(', ')})`
    const batching = options.batch && dialect !== 'oracle'
    if (batching) {
      for (let start = 0; start < records.length; start += BATCH_SIZE) {
        const chunk = records.slice(start, start + BATCH_SIZE)
        blocks.push(`INSERT INTO ${tableIdent} (${colList}) VALUES\n${chunk.map((r) => `  ${rowTuple(r)}`).join(',\n')};`)
        statements++
      }
    } else {
      blocks.push(records.map((r) => `INSERT INTO ${tableIdent} (${colList}) VALUES ${rowTuple(r)};`).join('\n'))
      statements += records.length
    }
  }

  if (options.transaction && blocks.length > 0) {
    blocks.push('COMMIT;')
    statements++
  }

  if (ctx.nulRemoved > 0) notes.push(`${ctx.nulRemoved} NUL character${ctx.nulRemoved === 1 ? ' was' : 's were'} removed from text values because databases cannot store them in string literals.`)
  if (dialect === 'mysql') notes.push('Backslashes are doubled for MySQL. If your server uses NO_BACKSLASH_ESCAPES, replace "\\\\" with "\\" in text values.')
  if (dialect === 'oracle') {
    if (columns.some((c) => c.kind === 'longtext' || c.kind === 'json')) notes.push('Oracle string literals are limited to 4000 characters, so very long text or JSON values may need to be split with TO_CLOB.')
    notes.push('Oracle stores an empty string as NULL.')
  }
  if (dialect === 'sqlite' && columns.some((c) => c.kind === 'timestamp')) notes.push('SQLite has no date type, so timestamps are stored as ISO text.')
  if (dialect === 'mysql' || dialect === 'sqlserver' || dialect === 'oracle') {
    if (columns.some((c) => c.kind === 'timestamp')) notes.push('Timestamps are written in UTC with millisecond precision and without a zone suffix.')
  }
  const inspection = inspectJson(text)
  notes.push(...summarizeWarnings(inspection))
  if (blocks.length === 0 || (!options.includeCreate && !options.includeInsert)) {
    return { ok: false, error: { message: 'Nothing to generate: turn on CREATE TABLE or INSERT.' } }
  }

  const sql = blocks.join('\n\n') + '\n'
  return {
    ok: true,
    sql,
    table,
    columns,
    notes: [...new Set(notes)],
    stats: { rows: records.length, columns: columns.length, statements, bytes: utf8Length(sql) },
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1048576).toFixed(2)} MB`
}

/** File name for the download, e.g. users.postgres.sql. */
export function downloadName(table: string, dialect: SqlDialect): string {
  const safe = table.replace(/[^\p{L}\p{N}_-]/gu, '_') || 'records'
  return `${safe}.${dialect}.sql`
}

export const SAMPLE_JSON = `[
  {
    "id": 101,
    "username": "alex_dev",
    "email": "alex@example.com",
    "is_active": true,
    "score": 98.5,
    "profile": { "bio": "Staff Engineer", "tags": ["react", "typescript"] },
    "created_at": "2026-08-18T10:30:00Z"
  },
  {
    "id": 102,
    "username": "sarah_k",
    "email": "sarah@example.com",
    "is_active": false,
    "score": 84,
    "profile": { "bio": "Security Researcher", "tags": ["crypto", "auth"] },
    "created_at": "2026-08-18T11:15:00Z"
  },
  {
    "id": 103,
    "username": "o'brien",
    "email": null,
    "is_active": true,
    "score": 71.25,
    "profile": null,
    "created_at": "2026-08-19T08:00:00+02:00"
  }
]`
