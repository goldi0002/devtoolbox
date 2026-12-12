/**
 * appsettings.json validation and formatting for ASP.NET Core / .NET.
 *
 * Follows Microsoft.Extensions.Configuration.Json: comments and trailing
 * commas are allowed, the root must be an object, every value is flattened to
 * a case-insensitive "Section:Key" path, and two values that flatten to the
 * same path make the file fail to load ("A duplicate key 'x' was found").
 * Pure functions.
 */

export type JsonValue = null | boolean | number | string | JsonValue[] | JsonObject
export interface JsonObject {
  [key: string]: JsonValue
}

interface Pos {
  line: number
  column: number
}

/** A parsed node that remembers where it came from. */
type Node =
  | { type: 'object'; entries: { key: string; keyPos: Pos; value: Node }[]; pos: Pos }
  | { type: 'array'; items: Node[]; pos: Pos }
  | { type: 'string'; value: string; pos: Pos }
  | { type: 'number'; raw: string; pos: Pos }
  | { type: 'boolean'; value: boolean; pos: Pos }
  | { type: 'null'; pos: Pos }

export class JsoncError extends Error {
  constructor(message: string, readonly line: number, readonly column: number) {
    super(`${message} (line ${line}, column ${column})`)
  }
}

/** JSON with // and /* *\/ comments and trailing commas, as .NET's configuration reader accepts. */
export function parseJsonc(text: string): { node: Node; hasComments: boolean } {
  let i = 0
  let line = 1
  let col = 1
  let hasComments = false
  const pos = (): Pos => ({ line, column: col })
  const fail = (msg: string): never => {
    throw new JsoncError(msg, line, col)
  }
  const advance = (n = 1) => {
    for (let k = 0; k < n; k++) {
      if (text[i] === '\n') {
        line++
        col = 1
      } else col++
      i++
    }
  }
  const skip = () => {
    for (;;) {
      const c = text[i]
      if (c === ' ' || c === '\t' || c === '\n' || c === '\r' || c === '﻿') advance()
      else if (c === '/' && text[i + 1] === '/') {
        hasComments = true
        while (i < text.length && text[i] !== '\n') advance()
      } else if (c === '/' && text[i + 1] === '*') {
        hasComments = true
        advance(2)
        while (i < text.length && !(text[i] === '*' && text[i + 1] === '/')) advance()
        if (i >= text.length) fail('Unclosed /* comment')
        advance(2)
      } else return
    }
  }
  const parseString = (): string => {
    if (text[i] !== '"') fail(text[i] === "'" ? 'Strings must use double quotes' : `Expected a string, found ${describe()}`)
    advance()
    let out = ''
    for (;;) {
      if (i >= text.length) fail('Unterminated string')
      const c = text[i]
      if (c === '"') {
        advance()
        return out
      }
      if (c === '\n') fail('Line break inside a string (use \\n)')
      if (c === '\\') {
        const e = text[i + 1]
        const map: Record<string, string> = { '"': '"', '\\': '\\', '/': '/', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t' }
        if (e in map) {
          out += map[e]
          advance(2)
        } else if (e === 'u' && /^[0-9a-fA-F]{4}$/.test(text.slice(i + 2, i + 6))) {
          out += String.fromCharCode(parseInt(text.slice(i + 2, i + 6), 16))
          advance(6)
        } else fail(`Invalid escape \\${e ?? ''}`)
      } else {
        out += c
        advance()
      }
    }
  }
  const describe = () => {
    if (i >= text.length) return 'the end of the file'
    if (text[i] === '"') return 'another string (missing comma?)'
    return `"${text[i]}"`
  }
  const parseValue = (): Node => {
    skip()
    const p = pos()
    const c = text[i]
    if (c === '{') {
      advance()
      const entries: { key: string; keyPos: Pos; value: Node }[] = []
      skip()
      while (text[i] !== '}') {
        skip()
        const keyPos = pos()
        const key = parseString()
        skip()
        if (text[i] !== ':') fail(`Expected ":" after "${key}", found ${describe()}`)
        advance()
        const value = parseValue()
        entries.push({ key, keyPos, value })
        skip()
        if (text[i] === ',') {
          advance()
          skip()
        } else if (text[i] !== '}') fail(`Expected "," or "}" after the value of "${key}", found ${describe()}`)
      }
      advance()
      return { type: 'object', entries, pos: p }
    }
    if (c === '[') {
      advance()
      const items: Node[] = []
      skip()
      while (text[i] !== ']') {
        items.push(parseValue())
        skip()
        if (text[i] === ',') {
          advance()
          skip()
        } else if (text[i] !== ']') fail(`Expected "," or "]" in the array, found ${describe()}`)
      }
      advance()
      return { type: 'array', items, pos: p }
    }
    if (c === '"' || c === "'") return { type: 'string', value: parseString(), pos: p }
    const num = text.slice(i).match(/^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/)
    if (num && num[0]) {
      advance(num[0].length)
      return { type: 'number', raw: num[0], pos: p }
    }
    for (const [word, node] of [
      ['true', { type: 'boolean', value: true, pos: p }],
      ['false', { type: 'boolean', value: false, pos: p }],
      ['null', { type: 'null', pos: p }],
    ] as const) {
      if (text.startsWith(word, i)) {
        advance(word.length)
        return node as Node
      }
    }
    return fail(`Unexpected ${describe()}`)
  }
  skip()
  if (i >= text.length) fail('The file is empty')
  const node = parseValue()
  skip()
  if (i < text.length) fail(`Unexpected ${describe()} after the end of the JSON`)
  return { node, hasComments }
}

const toValue = (n: Node): JsonValue => {
  switch (n.type) {
    case 'object': {
      const o: JsonObject = {}
      for (const e of n.entries) o[e.key] = toValue(e.value)
      return o
    }
    case 'array':
      return n.items.map(toValue)
    case 'string':
      return n.value
    case 'number':
      return Number(n.raw)
    case 'boolean':
      return n.value
    case 'null':
      return null
  }
}

// ── Flattening, as IConfiguration sees the file ─────────────────────────────

export interface FlatEntry {
  /** Section path, e.g. Logging:LogLevel:Default. */
  key: string
  /** The string IConfiguration returns (null becomes "", true becomes "True"). */
  value: string
  line: number
}

function scalarString(n: Node): string {
  if (n.type === 'string') return n.value
  if (n.type === 'number') return n.raw
  if (n.type === 'boolean') return n.value ? 'True' : 'False'
  return ''
}

/** Like .NET, a section keeps the spelling it was first written with: "Logging" then "logging" -> Logging. */
function canonical(path: string, casing: Map<string, string>): string {
  const lower = path.toLowerCase()
  const known = casing.get(lower)
  if (known !== undefined) return known
  casing.set(lower, path)
  return path
}

function flatten(node: Node, prefix: string, out: FlatEntry[], casing = new Map<string, string>()) {
  if (node.type === 'object') {
    for (const e of node.entries) {
      const key = canonical(prefix ? `${prefix}:${e.key}` : e.key, casing)
      if ((e.value.type === 'object' && e.value.entries.length === 0) || (e.value.type === 'array' && e.value.items.length === 0)) continue
      if (e.value.type === 'object' || e.value.type === 'array') flatten(e.value, key, out, casing)
      else out.push({ key, value: scalarString(e.value), line: e.keyPos.line })
    }
  } else if (node.type === 'array') {
    node.items.forEach((item, idx) => {
      const key = `${prefix}:${idx}`
      if (item.type === 'object' || item.type === 'array') flatten(item, key, out, casing)
      else out.push({ key, value: scalarString(item), line: item.pos.line })
    })
  }
}

// ── Checks ──────────────────────────────────────────────────────────────────

export type Severity = 'error' | 'warning' | 'info'

export interface Finding {
  severity: Severity
  message: string
  line?: number
  key?: string
}

export interface AppSettingsReport {
  ok: boolean
  findings: Finding[]
  entries: FlatEntry[]
  value?: JsonValue
  hasComments: boolean
}

const LOG_LEVELS = ['Trace', 'Debug', 'Information', 'Warning', 'Error', 'Critical', 'None']
const SECRET_KEY_RE = /(password|passwd|pwd|secret|apikey|api_key|accesskey|access_key|privatekey|private_key|token|sas)$/i
const CONN_PASSWORD_RE = /(^|;)\s*(password|pwd)\s*=\s*[^;\s]/i

export function validateAppSettings(text: string): AppSettingsReport {
  let parsed: { node: Node; hasComments: boolean }
  try {
    parsed = parseJsonc(text)
  } catch (e) {
    const err = e as JsoncError
    return { ok: false, findings: [{ severity: 'error', message: err.message, line: err.line }], entries: [], hasComments: false }
  }
  const { node, hasComments } = parsed
  const findings: Finding[] = []
  if (node.type !== 'object') {
    findings.push({ severity: 'error', message: `The top-level value must be an object { ... }, not ${node.type === 'array' ? 'an array' : `a ${node.type}`}. .NET refuses to load the file.` })
    return { ok: false, findings, entries: [], hasComments }
  }

  const entries: FlatEntry[] = []
  flatten(node, '', entries)

  // Duplicates: .NET compares the flattened keys case-insensitively.
  const seen = new Map<string, FlatEntry>()
  for (const e of entries) {
    const k = e.key.toLowerCase()
    const prev = seen.get(k)
    if (prev) {
      findings.push({
        severity: 'error',
        key: e.key,
        line: e.line,
        message: `Duplicate key "${e.key}" (also on line ${prev.line}). Keys are case-insensitive, and .NET fails to load the file with "A duplicate key was found".`,
      })
    } else seen.set(k, e)
  }

  // Sections declared twice with different casing load, but merge silently.
  const walkSections = (n: Node, path: string) => {
    if (n.type !== 'object') return
    const byLower = new Map<string, string>()
    for (const e of n.entries) {
      const lower = e.key.toLowerCase()
      const other = byLower.get(lower)
      if (other !== undefined && e.value.type === 'object') {
        findings.push({
          severity: 'warning',
          key: `${path}${e.key}`,
          line: e.keyPos.line,
          message: `"${e.key}" and "${other}" are the same section (keys are case-insensitive); their settings are merged into one.`,
        })
      }
      byLower.set(lower, e.key)
      if (e.key.includes(':')) {
        findings.push({ severity: 'info', key: e.key, line: e.keyPos.line, message: `"${e.key}" contains ":", which .NET reads as a nested section path.` })
      }
      if (e.key.trim() === '') findings.push({ severity: 'warning', line: e.keyPos.line, message: 'Empty key: it loads, but nothing can bind to it.' })
      if (e.value.type === 'null') {
        findings.push({ severity: 'info', key: `${path}${e.key}`, line: e.keyPos.line, message: `"${path}${e.key}" is null, which IConfiguration reads as an empty string.` })
      }
      walkSections(e.value, `${path}${e.key}:`)
    }
  }
  walkSections(node, '')

  for (const e of entries) {
    const parts = e.key.split(':')
    // Logging:LogLevel:<Category> and Logging:<Provider>:LogLevel:<Category>
    const logIdx = parts.findIndex(p => p.toLowerCase() === 'loglevel')
    if (parts[0].toLowerCase() === 'logging' && logIdx > 0 && logIdx === parts.length - 2) {
      // .NET parses the level with Enum.TryParse, so names (any case) and 0-6 are accepted.
      const level = e.value.trim()
      if (/^\d+$/.test(level)) {
        if (Number(level) > 6) findings.push({ severity: 'warning', key: e.key, line: e.line, message: `Log level ${level} is not a defined level (0 = Trace ... 6 = None). Use a name such as Information.` })
      } else if (!LOG_LEVELS.some(l => l.toLowerCase() === level.toLowerCase())) {
        findings.push({ severity: 'error', key: e.key, line: e.line, message: `"${e.value}" is not a log level, so the app fails at startup. Use one of: ${LOG_LEVELS.join(', ')}.` })
      }
    }
    // Kestrel:Endpoints:<Name>:Url
    if (/^kestrel:endpoints:[^:]+:url$/i.test(e.key)) {
      if (!/^https?:\/\/[^\s/]+/i.test(e.value)) {
        findings.push({ severity: 'error', key: e.key, line: e.line, message: `Kestrel endpoint URL "${e.value}" must start with http:// or https:// and include a host, e.g. http://localhost:5000 or https://*:5001.` })
      }
    }
    const last = parts[parts.length - 1]
    const isConn = parts[0].toLowerCase() === 'connectionstrings' || /connectionstring$/i.test(last)
    if (e.value && isConn && CONN_PASSWORD_RE.test(e.value)) {
      findings.push({
        severity: 'warning',
        key: e.key,
        line: e.line,
        message: `Connection string "${e.key}" contains a password. Keep it out of source control: use user secrets in development and environment variables or a vault in production.`,
      })
    } else if (e.value && SECRET_KEY_RE.test(last)) {
      findings.push({
        severity: 'warning',
        key: e.key,
        line: e.line,
        message: `"${e.key}" looks like a secret. Keep secrets out of appsettings.json: use user secrets in development and environment variables or a vault in production.`,
      })
    }
    if (e.key.toLowerCase() === 'allowedhosts' && e.value === '*') {
      findings.push({ severity: 'info', key: e.key, line: e.line, message: 'AllowedHosts is "*", so host filtering accepts any host name. List your domains (separated by ";") in production.' })
    }
  }

  const severityRank: Record<Severity, number> = { error: 0, warning: 1, info: 2 }
  findings.sort((a, b) => severityRank[a.severity] - severityRank[b.severity] || (a.line ?? 0) - (b.line ?? 0))
  return { ok: !findings.some(f => f.severity === 'error'), findings, entries, value: toValue(node), hasComments }
}

/** Pretty-prints the settings. Comments are not kept. */
export function formatAppSettings(value: JsonValue, indent: number): string {
  return `${JSON.stringify(value, null, indent)}\n`
}

/** Environment variable form: Logging__LogLevel__Default=Information (__ replaces : on every OS). */
export function toEnvironmentVariables(entries: FlatEntry[]): string {
  return entries.map(e => `${e.key.replace(/:/g, '__')}=${e.value}`).join('\n')
}

export const SAMPLE_APPSETTINGS = `{
  // Logging levels per category
  "Logging": {
    "LogLevel": {
      "Default": "Information",
      "Microsoft.AspNetCore": "Warning"
    }
  },
  "AllowedHosts": "*",
  "ConnectionStrings": {
    "Default": "Server=localhost;Database=Shop;User Id=app;Password=P@ssw0rd;"
  },
  "Kestrel": {
    "Endpoints": {
      "Http": { "Url": "http://localhost:5000" }
    }
  },
  "Features": {
    "EnableBeta": true,
    "MaxItems": 50,
  },
}
`
