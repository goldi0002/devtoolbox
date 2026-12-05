import { diffArrays, diffWordsWithSpace } from 'diff'

export interface DiffOptions {
  ignoreWhitespace: boolean
  ignoreCase: boolean
  ignoreTrailing: boolean
}

export const DEFAULT_OPTIONS: DiffOptions = { ignoreWhitespace: false, ignoreCase: false, ignoreTrailing: false }

/** Per-side caps that keep the diff responsive on the main thread. */
export const MAX_LINES = 5000
export const MAX_CHARS = 1_000_000

export type RowType = 'add' | 'del' | 'same'

export interface Segment {
  text: string
  changed: boolean
}

export interface DiffRow {
  type: RowType
  /** 1-based line number in the original, or null for added lines. */
  oldNo: number | null
  /** 1-based line number in the changed text, or null for removed lines. */
  newNo: number | null
  text: string
  /** Word-level pieces, present only for lines paired with a counterpart. */
  segments?: Segment[]
  /** Index of the change block this row belongs to, or -1 for unchanged rows. */
  group: number
}

export interface DiffStats {
  added: number
  removed: number
  unchanged: number
  /** Number of separate changed blocks. */
  changes: number
  /** 0 to 100, based on how many lines are shared. */
  similarity: number
}

export type DiffResult =
  | { ok: true; rows: DiffRow[]; stats: DiffStats }
  | { ok: false; error: string }

/** Splits on CRLF or LF; a trailing newline does not create an extra empty line. */
export function splitLines(text: string): string[] {
  if (text === '') return []
  const lines = text.split(/\r\n|\n/)
  if (lines.length > 1 && lines[lines.length - 1] === '') lines.pop()
  return lines
}

export function normalizeLine(line: string, o: DiffOptions): string {
  let s = line
  if (o.ignoreTrailing) s = s.replace(/[ \t]+$/, '')
  if (o.ignoreWhitespace) s = s.replace(/\s+/g, ' ').trim()
  if (o.ignoreCase) s = s.toLowerCase()
  return s
}

function wordSegments(a: string, b: string, o: DiffOptions): [Segment[], Segment[]] {
  const parts = diffWordsWithSpace(a, b, { ignoreCase: o.ignoreCase })
  const left: Segment[] = []
  const right: Segment[] = []
  for (const p of parts) {
    if (p.added) right.push({ text: p.value, changed: true })
    else if (p.removed) left.push({ text: p.value, changed: true })
    else {
      left.push({ text: p.value, changed: false })
      right.push({ text: p.value, changed: false })
    }
  }
  return [left, right]
}

const fmt = (n: number) => n.toLocaleString('en-US')

export function computeDiff(a: string, b: string, options: DiffOptions = DEFAULT_OPTIONS): DiffResult {
  if (a.length > MAX_CHARS || b.length > MAX_CHARS) {
    return { ok: false, error: `Each side can hold up to ${fmt(MAX_CHARS)} characters. Trim the text or compare it in sections.` }
  }
  const left = splitLines(a)
  const right = splitLines(b)
  if (left.length > MAX_LINES || right.length > MAX_LINES) {
    return {
      ok: false,
      error: `Each side can hold up to ${fmt(MAX_LINES)} lines (you have ${fmt(left.length)} and ${fmt(right.length)}). Trim the text or compare it in sections.`,
    }
  }

  const parts = diffArrays(left, right, {
    comparator: (x: string, y: string) => normalizeLine(x, options) === normalizeLine(y, options),
  })

  const rows: DiffRow[] = []
  let oi = 0
  let ni = 0
  let group = -1
  let inChange = false
  let blockStart = 0
  const pairBlock = () => {
    const block = rows.slice(blockStart)
    const dels = block.filter(r => r.type === 'del')
    const adds = block.filter(r => r.type === 'add')
    const n = Math.min(dels.length, adds.length)
    for (let i = 0; i < n; i++) {
      const [l, r] = wordSegments(dels[i].text, adds[i].text, options)
      dels[i].segments = l
      adds[i].segments = r
    }
  }

  for (const part of parts) {
    const count = part.count ?? part.value.length
    if (part.added || part.removed) {
      if (!inChange) {
        inChange = true
        group++
        blockStart = rows.length
      }
      for (let i = 0; i < count; i++) {
        if (part.removed) rows.push({ type: 'del', oldNo: ++oi, newNo: null, text: left[oi - 1], group })
        else rows.push({ type: 'add', oldNo: null, newNo: ++ni, text: right[ni - 1], group })
      }
    } else {
      if (inChange) {
        pairBlock()
        inChange = false
      }
      for (let i = 0; i < count; i++) {
        oi++
        ni++
        rows.push({ type: 'same', oldNo: oi, newNo: ni, text: right[ni - 1], group: -1 })
      }
    }
  }
  if (inChange) pairBlock()

  const added = rows.filter(r => r.type === 'add').length
  const removed = rows.filter(r => r.type === 'del').length
  const unchanged = rows.length - added - removed
  const total = left.length + right.length
  const similarity = total === 0 ? 100 : Math.round(((unchanged * 2) / total) * 100)
  return { ok: true, rows, stats: { added, removed, unchanged, changes: group + 1, similarity } }
}

export interface SideRow {
  left: DiffRow | null
  right: DiffRow | null
  group: number
}

/** Lines up removed and added lines of the same change block next to each other. */
export function toSideBySide(rows: DiffRow[]): SideRow[] {
  const out: SideRow[] = []
  let i = 0
  while (i < rows.length) {
    const r = rows[i]
    if (r.type === 'same') {
      out.push({ left: r, right: r, group: -1 })
      i++
      continue
    }
    const dels: DiffRow[] = []
    const adds: DiffRow[] = []
    while (i < rows.length && rows[i].type !== 'same' && rows[i].group === r.group) {
      if (rows[i].type === 'del') dels.push(rows[i])
      else adds.push(rows[i])
      i++
    }
    const n = Math.max(dels.length, adds.length)
    for (let k = 0; k < n; k++) out.push({ left: dels[k] ?? null, right: adds[k] ?? null, group: r.group })
  }
  return out
}

/** Unified diff text (git style) with hunks and `context` lines around each change. */
export function toUnifiedDiff(rows: DiffRow[], context = 3, oldName = 'original', newName = 'changed'): string {
  const ranges: Array<[number, number]> = []
  rows.forEach((r, idx) => {
    if (r.type === 'same') return
    const s = Math.max(0, idx - context)
    const e = Math.min(rows.length - 1, idx + context)
    const last = ranges[ranges.length - 1]
    if (last && s <= last[1] + 1) last[1] = Math.max(last[1], e)
    else ranges.push([s, e])
  })
  if (ranges.length === 0) return ''
  const lines = [`--- ${oldName}`, `+++ ${newName}`]
  for (const [s, e] of ranges) {
    const slice = rows.slice(s, e + 1)
    const before = rows.slice(0, s)
    const oldCount = slice.filter(r => r.type !== 'add').length
    const newCount = slice.filter(r => r.type !== 'del').length
    const oldBefore = before.filter(r => r.type !== 'add').length
    const newBefore = before.filter(r => r.type !== 'del').length
    // An empty side is anchored to the line before it, as git does.
    const oldStart = oldCount === 0 ? oldBefore : oldBefore + 1
    const newStart = newCount === 0 ? newBefore : newBefore + 1
    lines.push(`@@ -${oldStart},${oldCount} +${newStart},${newCount} @@`)
    for (const r of slice) lines.push((r.type === 'add' ? '+' : r.type === 'del' ? '-' : ' ') + r.text)
  }
  return lines.join('\n') + '\n'
}
