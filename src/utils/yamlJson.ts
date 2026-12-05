import YAML from 'yaml'
import { parseJsonInput } from './jsonDiff'
import { byteLength } from './minifyStats'

export type YamlJsonDirection = 'yaml-to-json' | 'json-to-yaml'

export type YamlStyle = 'block' | 'flow'

export interface YamlJsonOptions {
  indent: 2 | 4
  sortKeys: boolean
  /** JSON to YAML only: write collections in block (indented) or flow ({ a: 1 }) style. */
  style: YamlStyle
  /** JSON to YAML only: wrap every string value in double quotes. */
  quoteStrings: boolean
}

export const DEFAULT_OPTIONS: YamlJsonOptions = { indent: 2, sortKeys: false, style: 'block', quoteStrings: false }

export interface YamlJsonError {
  message: string
  /** Plain-language explanation of the usual cause and fix. */
  hint?: string
  line?: number
  column?: number
  /** The offending source line, trimmed, with tabs made visible. */
  excerpt?: string
}

export interface DataStats {
  /** Total number of object keys at any depth. */
  keys: number
  /** Nesting depth of the data: a scalar is 0, a flat object is 1. */
  depth: number
}

export interface YamlJsonSuccess {
  ok: true
  output: string
  /** One-line description of the parsed input, e.g. "mapping with 4 keys". */
  summary: string
  /** Number of YAML documents read (always 1 for JSON). */
  documents: number
  stats: DataStats
  /** Non-fatal observations about the conversion. */
  notes: string[]
}

export type YamlJsonResult = YamlJsonSuccess | { ok: false; error: YamlJsonError } | { ok: 'empty' }

export const YAML_SPEC_NOTE =
  'Parsed as YAML 1.2 (core schema): yes, no, on and off stay strings; only true and false are booleans.'

/** Counts object keys and finds the depth of any parsed value. */
export function dataStats(value: unknown): DataStats {
  let keys = 0
  const walk = (node: unknown): number => {
    if (node === null || typeof node !== 'object') return 0
    let deepest = 0
    if (Array.isArray(node)) {
      for (const item of node) deepest = Math.max(deepest, walk(item))
      return deepest + 1
    }
    for (const [, child] of Object.entries(node as Record<string, unknown>)) {
      keys++
      deepest = Math.max(deepest, walk(child))
    }
    return deepest + 1
  }
  const depth = walk(value)
  return { keys, depth }
}

/** "mapping with 3 keys", "sequence of 2 items", "string" ... for the validity chip. */
export function describeValue(value: unknown): string {
  if (value === null || value === undefined) return 'empty document (null)'
  if (Array.isArray(value)) return `sequence of ${value.length} ${value.length === 1 ? 'item' : 'items'}`
  if (typeof value === 'object') {
    const n = Object.keys(value as object).length
    return `mapping with ${n} top-level ${n === 1 ? 'key' : 'keys'}`
  }
  return `${typeof value} value`
}

export function sortObjectKeys(value: unknown): unknown {
  if (value === null || typeof value !== 'object') return value
  if (Array.isArray(value)) return value.map(sortObjectKeys)
  const source = value as Record<string, unknown>
  const out: Record<string, unknown> = {}
  for (const key of Object.keys(source).sort()) out[key] = sortObjectKeys(source[key])
  return out
}

/** Friendly explanations for the yaml library's error codes. */
export function hintForYamlError(code: string | undefined): string | undefined {
  switch (code) {
    case 'TAB_AS_INDENT':
      return 'YAML does not allow tab characters for indentation. Replace the tab with spaces.'
    case 'DUPLICATE_KEY':
      return 'The same key appears twice in one mapping. Rename or remove one of them; JSON would silently keep only the last.'
    case 'BAD_INDENT':
      return 'Items at the same level must start in exactly the same column. Check the spaces at the start of this line.'
    case 'MISSING_CHAR':
      return 'A closing quote, bracket or brace is missing. Check that every opening character is closed.'
    case 'UNEXPECTED_TOKEN':
    case 'BLOCK_AS_IMPLICIT_KEY':
    case 'MULTILINE_IMPLICIT_KEY':
      return 'This line does not fit the structure above it. Check the indentation and that every key has a colon followed by a space.'
    case 'BAD_ALIAS':
      return 'An alias (*name) refers to an anchor (&name) that is not defined earlier in the document.'
    default:
      return undefined
  }
}

function excerptFor(source: string, line: number | undefined): string | undefined {
  if (line === undefined) return undefined
  const text = source.split('\n')[line - 1]
  if (text === undefined) return undefined
  const visible = text.replace(/\r$/, '').replace(/\t/g, '→').trim()
  if (!visible) return undefined
  return visible.length > 90 ? `${visible.slice(0, 87)}...` : visible
}

function yamlError(source: string, message: string, code: string | undefined, pos?: { line: number; col: number }): YamlJsonError {
  const clean = message.split('\n')[0].replace(/\s*at line \d+, column \d+:?$/, '').trim()
  const error: YamlJsonError = { message: clean || 'Invalid YAML' }
  const hint = hintForYamlError(code)
  if (hint) error.hint = hint
  if (pos) {
    error.line = pos.line
    error.column = pos.col
    const excerpt = excerptFor(source, pos.line)
    if (excerpt) error.excerpt = excerpt
  }
  return error
}

/** Whether the text has an unquoted yes/no/on/off value, which YAML 1.1 readers treat as a boolean. */
export function hasYaml11BooleanWords(source: string): boolean {
  return /(:\s+|^\s*-\s+)(yes|no|on|off|y|n)\s*(#.*)?$/im.test(source)
}

interface ParsedYaml {
  ok: true
  value: unknown
  documents: number
}

export function parseYamlInput(source: string): ParsedYaml | { ok: false; error: YamlJsonError } {
  const parsed = YAML.parseAllDocuments(source)
  const docs = Array.isArray(parsed) ? parsed : [parsed]
  for (const doc of docs) {
    const first = doc.errors[0]
    if (first) {
      return { ok: false, error: yamlError(source, first.message, first.code, first.linePos?.[0]) }
    }
  }
  try {
    const values = docs.map((doc) => doc.toJS())
    // A trailing "---" can leave an empty final document; do not count it.
    while (values.length > 1 && values[values.length - 1] === null && docs[docs.length - 1].contents === null) {
      values.pop()
    }
    return values.length === 1 ? { ok: true, value: values[0], documents: 1 } : { ok: true, value: values, documents: values.length }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid YAML'
    return { ok: false, error: { message, hint: hintForYamlError('BAD_ALIAS') } }
  }
}

export function convertYamlJson(direction: YamlJsonDirection, text: string, options: YamlJsonOptions): YamlJsonResult {
  if (!text.trim()) return { ok: 'empty' }
  const notes: string[] = []

  if (direction === 'yaml-to-json') {
    const parsed = parseYamlInput(text)
    if (!parsed.ok) return parsed
    const value = options.sortKeys ? sortObjectKeys(parsed.value) : parsed.value
    const output = JSON.stringify(value, null, options.indent) ?? 'null'
    notes.push(YAML_SPEC_NOTE)
    if (parsed.documents > 1) notes.push(`${parsed.documents} YAML documents found; they are written as a JSON array.`)
    return {
      ok: true,
      output,
      summary: parsed.documents > 1 ? `${parsed.documents} documents` : describeValue(parsed.value),
      documents: parsed.documents,
      stats: dataStats(parsed.value),
      notes,
    }
  }

  const parsed = parseJsonInput(text)
  if (!parsed.ok) {
    const error: YamlJsonError = { message: parsed.error.replace(/\s+\(line \d+ column \d+\)/, '') }
    if (parsed.line) {
      error.line = parsed.line
      error.column = parsed.column
      const excerpt = excerptFor(text, parsed.line)
      if (excerpt) error.excerpt = excerpt
    }
    if (/,\s*[}\]]/.test(text)) error.hint = 'JSON does not allow a trailing comma before a closing bracket or brace.'
    else if (/^\s*[{,]\s*'/m.test(text) || /'\s*:/.test(text)) error.hint = 'JSON strings and keys need double quotes, not single quotes.'
    return { ok: false, error }
  }
  const value = options.sortKeys ? sortObjectKeys(parsed.value) : parsed.value
  const output = YAML.stringify(value, {
    indent: options.indent,
    collectionStyle: options.style,
    defaultStringType: options.quoteStrings ? 'QUOTE_DOUBLE' : 'PLAIN',
    defaultKeyType: 'PLAIN',
  })
  if (!options.quoteStrings && hasYaml11BooleanWords(output)) {
    notes.push('Some string values are written unquoted (yes, no, on, off). YAML 1.1 readers such as PyYAML and Kubernetes tooling treat them as booleans; turn on "Quote strings" to be safe.')
  }
  return {
    ok: true,
    output,
    summary: describeValue(parsed.value),
    documents: 1,
    stats: dataStats(parsed.value),
    notes,
  }
}

export interface IoStats {
  inputBytes: number
  outputBytes: number
  inputLines: number
  outputLines: number
}

function lineCount(text: string): number {
  return text ? text.replace(/\n$/, '').split('\n').length : 0
}

export function ioStats(input: string, output: string): IoStats {
  return {
    inputBytes: byteLength(input),
    outputBytes: byteLength(output),
    inputLines: lineCount(input),
    outputLines: lineCount(output),
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  return `${(bytes / 1024).toFixed(1)} KB`
}

/** Status line shown in the aria-live region. */
export function describeError(error: YamlJsonError, format: 'YAML' | 'JSON'): string {
  if (error.line === undefined) return `Invalid ${format}: ${error.message}`
  const column = error.column === undefined ? '' : `, column ${error.column}`
  return `Invalid ${format} at line ${error.line}${column}: ${error.message}`
}

export function fileExtension(direction: YamlJsonDirection): 'json' | 'yaml' {
  return direction === 'yaml-to-json' ? 'json' : 'yaml'
}

export interface YamlJsonExample {
  id: string
  label: string
  direction: YamlJsonDirection
  text: string
}

const K8S = `apiVersion: apps/v1
kind: Deployment
metadata:
  name: api-service
  namespace: production
  labels:
    app: api-service
    tier: backend
spec:
  replicas: 3
  selector:
    matchLabels:
      app: api-service
  template:
    metadata:
      labels:
        app: api-service
    spec:
      containers:
        - name: server
          image: node:20-alpine
          ports:
            - containerPort: 3000
          env:
            - name: NODE_ENV
              value: production
            - name: PORT
              value: "3000"
`

const COMPOSE = `services:
  web:
    image: nginx:1.27
    ports:
      - "8080:80"
    depends_on:
      - api
  api:
    build: ./api
    environment:
      DATABASE_URL: postgres://db:5432/app
      DEBUG: "false"
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:3000/health"]
      interval: 30s
  db:
    image: postgres:16
    volumes:
      - pgdata:/var/lib/postgresql/data
volumes:
  pgdata: {}
`

const GITHUB_ACTIONS = `name: CI
on:
  push:
    branches: [main]
  pull_request:
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: npm ci
      - run: npm test
`

const API_RESPONSE = `{
  "status": "ok",
  "page": 1,
  "total": 2,
  "users": [
    { "id": 101, "name": "Ada Lovelace", "active": true, "roles": ["admin", "editor"], "manager": null },
    { "id": 102, "name": "Grace Hopper", "active": false, "roles": [], "manager": 101 }
  ]
}`

export const EXAMPLES: ReadonlyArray<YamlJsonExample> = [
  { id: 'kubernetes', label: 'Kubernetes manifest', direction: 'yaml-to-json', text: K8S },
  { id: 'compose', label: 'docker-compose', direction: 'yaml-to-json', text: COMPOSE },
  { id: 'actions', label: 'GitHub Actions', direction: 'yaml-to-json', text: GITHUB_ACTIONS },
  { id: 'api', label: 'JSON API response', direction: 'json-to-yaml', text: API_RESPONSE },
]

export function defaultExample(direction: YamlJsonDirection): YamlJsonExample {
  return EXAMPLES.find((e) => e.direction === direction) ?? EXAMPLES[0]
}

export function isExampleText(text: string): boolean {
  return EXAMPLES.some((e) => e.text === text)
}
