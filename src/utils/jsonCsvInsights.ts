import { flattenObject, parseCsvLine } from './jsonCsv'

export interface Location {
  line: number
  column: number
}

/** Converts a 0-based character offset into a 1-based line and column. */
export function offsetToLocation(text: string, offset: number): Location {
  const end = Math.max(0, Math.min(offset, text.length))
  let line = 1
  let lineStart = 0
  for (let i = 0; i < end; i++) {
    if (text[i] === '\n') {
      line++
      lineStart = i + 1
    }
  }
  return { line, column: end - lineStart + 1 }
}

/** Pulls a line and column out of the different wordings engines use for JSON.parse errors. */
export function jsonErrorLocation(text: string, message: string): Location | null {
  const lc = /line (\d+) column (\d+)/i.exec(message)
  if (lc) return { line: Number(lc[1]), column: Number(lc[2]) }
  const pos = /position (\d+)/i.exec(message)
  if (pos) return offsetToLocation(text, Number(pos[1]))
  if (/end of (JSON )?input|unexpected end/i.test(message)) return offsetToLocation(text, text.length)
  return null
}

export type JsonInputInfo =
  | { kind: 'empty' }
  | { kind: 'array'; rows: number; columns: number; objects: number }
  | { kind: 'object'; columns: number }
  | { kind: 'scalar'; message: string }
  | { kind: 'invalid'; message: string; location: Location | null }

export function countJsonColumns(items: unknown[], flatten: boolean): number {
  const keys = new Set<string>()
  for (const item of items) {
    if (item && typeof item === 'object') {
      const flat = flatten ? flattenObject(item) : (item as Record<string, unknown>)
      Object.keys(flat).forEach((k) => keys.add(k))
    }
  }
  return keys.size
}

export function analyzeJsonInput(text: string, flatten = true): JsonInputInfo {
  if (!text.trim()) return { kind: 'empty' }
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid JSON'
    return { kind: 'invalid', message, location: jsonErrorLocation(text, message) }
  }
  if (Array.isArray(parsed)) {
    const objects = parsed.filter((x) => x && typeof x === 'object' && !Array.isArray(x)).length
    return { kind: 'array', rows: parsed.length, objects, columns: countJsonColumns(parsed, flatten) }
  }
  if (parsed && typeof parsed === 'object') {
    return { kind: 'object', columns: countJsonColumns([parsed], flatten) }
  }
  return { kind: 'scalar', message: 'The JSON is a single value, not an array of objects.' }
}

/** Wraps a JSON object in a one-item array, keeping the original text indented. */
export function wrapObjectInArray(text: string): string {
  return JSON.stringify([JSON.parse(text)], null, 2)
}

export interface CsvRecord {
  text: string
  /** 1-based line the record starts on. */
  line: number
}

export interface CsvSplit {
  records: CsvRecord[]
  /** Line where a quote was opened and never closed, or null. */
  unterminatedQuoteLine: number | null
}

/** Splits CSV text into records, keeping newlines that sit inside quoted fields. Blank lines are skipped. */
export function splitCsvRecords(text: string): CsvSplit {
  const records: CsvRecord[] = []
  let current = ''
  let inQuotes = false
  let line = 1
  let startLine = 1
  let quoteLine = 1
  const push = () => {
    if (current.trim() !== '') records.push({ text: current, line: startLine })
    current = ''
  }
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (ch === '"') {
      if (inQuotes && text[i + 1] === '"') {
        current += '""'
        i++
        continue
      }
      if (!inQuotes) quoteLine = line
      inQuotes = !inQuotes
      current += ch
    } else if ((ch === '\n' || (ch === '\r' && text[i + 1] === '\n')) && !inQuotes) {
      if (ch === '\r') i++
      push()
      line++
      startLine = line
    } else {
      if (ch === '\n') line++
      current += ch
    }
  }
  push()
  return { records, unterminatedQuoteLine: inQuotes ? quoteLine : null }
}

export type CsvInputInfo =
  | { kind: 'empty' }
  | {
      kind: 'ok'
      rows: number
      columns: number
      /** Lines (1-based) of data rows whose cell count differs from the header. */
      raggedLines: number[]
      unterminatedQuoteLine: number | null
    }

export function analyzeCsvInput(text: string, delimiter: string): CsvInputInfo {
  if (!text.trim()) return { kind: 'empty' }
  const { records, unterminatedQuoteLine } = splitCsvRecords(text)
  if (records.length === 0) return { kind: 'empty' }
  const columns = parseCsvLine(records[0].text, delimiter).length
  const raggedLines: number[] = []
  for (const rec of records.slice(1)) {
    if (parseCsvLine(rec.text.trim(), delimiter).length !== columns) raggedLines.push(rec.line)
  }
  return { kind: 'ok', rows: records.length - 1, columns, raggedLines, unterminatedQuoteLine }
}

export function delimiterName(delimiter: string): string {
  switch (delimiter) {
    case ',':
      return 'comma'
    case ';':
      return 'semicolon'
    case '\t':
      return 'tab'
    case '|':
      return 'pipe'
    default:
      return delimiter
  }
}

export interface TableData {
  headers: string[]
  rows: string[][]
}

/** Parses delimited text (as produced by jsonToCsv) into a table for preview. */
export function parseCsvTable(text: string, delimiter: string, hasHeader = true): TableData {
  const { records } = splitCsvRecords(text)
  if (records.length === 0) return { headers: [], rows: [] }
  const parsed = records.map((r) => parseCsvLine(r.text, delimiter))
  if (hasHeader) return { headers: parsed[0], rows: parsed.slice(1) }
  const width = Math.max(...parsed.map((r) => r.length))
  return { headers: Array.from({ length: width }, (_, i) => `Column ${i + 1}`), rows: parsed }
}

/** Table for a JSON array result (csv to json direction). */
export function tableFromObjects(items: unknown[]): TableData {
  const headers = new Set<string>()
  for (const item of items) {
    if (item && typeof item === 'object') Object.keys(item).forEach((k) => headers.add(k))
  }
  const cols = Array.from(headers)
  const rows = items.map((item) =>
    cols.map((h) => {
      const v = (item as Record<string, unknown> | null)?.[h]
      return typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v ?? '')
    }),
  )
  return { headers: cols, rows }
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / 1024 / 1024).toFixed(1)} MB`
}

export function byteLength(text: string): number {
  return new TextEncoder().encode(text).length
}
