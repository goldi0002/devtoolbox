import { describe, expect, it } from 'vitest'
import { computeDiff, splitLines, toSideBySide, toUnifiedDiff, MAX_LINES, DEFAULT_OPTIONS } from '../utils/textDiff'

const run = (a: string, b: string, o = DEFAULT_OPTIONS) => {
  const r = computeDiff(a, b, o)
  if (!r.ok) throw new Error(r.error)
  return r
}

describe('splitLines', () => {
  it('handles empty, trailing newline and CRLF', () => {
    expect(splitLines('')).toEqual([])
    expect(splitLines('a\nb\n')).toEqual(['a', 'b'])
    expect(splitLines('a\r\nb')).toEqual(['a', 'b'])
  })
})

describe('computeDiff', () => {
  it('counts added, removed and unchanged lines', () => {
    const r = run('one\ntwo\nthree\n', 'one\n2\nthree\nfour\n')
    expect(r.stats).toMatchObject({ added: 2, removed: 1, unchanged: 2, changes: 2 })
    expect(r.rows.map(x => x.type)).toEqual(['same', 'del', 'add', 'same', 'add'])
  })

  it('numbers lines on both sides', () => {
    const r = run('a\nb', 'a\nc\nd')
    expect(r.rows.map(x => [x.oldNo, x.newNo])).toEqual([[1, 1], [2, null], [null, 2], [null, 3]])
  })

  it('reports identical text as 100% similar with no changes', () => {
    const r = run('x\ny', 'x\ny')
    expect(r.stats.changes).toBe(0)
    expect(r.stats.similarity).toBe(100)
  })

  it('adds word-level segments to paired lines', () => {
    const r = run('const a = 1', 'const a = 2')
    const del = r.rows.find(x => x.type === 'del')
    expect(del?.segments?.filter(s => s.changed).map(s => s.text)).toEqual(['1'])
  })

  it('honours the ignore options', () => {
    expect(run('Hello  World', 'hello world', { ...DEFAULT_OPTIONS, ignoreCase: true, ignoreWhitespace: true }).stats.changes).toBe(0)
    expect(run('a  ', 'a', { ...DEFAULT_OPTIONS, ignoreTrailing: true }).stats.changes).toBe(0)
    expect(run('a  ', 'a').stats.changes).toBe(1)
    expect(run('A', 'a').stats.changes).toBe(1)
  })

  it('refuses inputs over the line cap', () => {
    const big = Array.from({ length: MAX_LINES + 1 }, (_, i) => `l${i}`).join('\n')
    expect(computeDiff(big, 'x').ok).toBe(false)
  })
})

describe('toSideBySide', () => {
  it('pairs removed and added lines of one block', () => {
    const side = toSideBySide(run('a\nb\nc', 'a\nB\nC\nD\nc').rows)
    expect(side.map(s => [s.left?.text ?? null, s.right?.text ?? null])).toEqual([
      ['a', 'a'],
      ['b', 'B'],
      [null, 'C'],
      [null, 'D'],
      ['c', 'c'],
    ])
  })
})

describe('toUnifiedDiff', () => {
  it('returns an empty string without changes', () => {
    expect(toUnifiedDiff(run('a', 'a').rows)).toBe('')
  })
  it('writes headers, hunk ranges and prefixed lines', () => {
    const out = toUnifiedDiff(run('PORT=3000\nDEBUG=true\n', 'PORT=8080\nDEBUG=true\nLOG=info\n').rows)
    expect(out).toBe('--- original\n+++ changed\n@@ -1,2 +1,3 @@\n-PORT=3000\n+PORT=8080\n DEBUG=true\n+LOG=info\n')
  })
})
