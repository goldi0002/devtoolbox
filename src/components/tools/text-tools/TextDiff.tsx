import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { ArrowLeftRight, ArrowDown, ArrowUp, Download, FileDiff, AlertTriangle, CheckCircle2 } from 'lucide-react'
import ToolLayout from '../../ToolLayout'
import TextAreaField from '../../ui/TextAreaField'
import SectionPanel from '../../ui/SectionPanel'
import StatCard from '../../ui/StatCard'
import OutputPanel from '../../ui/OutputPanel'
import { readHashData } from '../../../lib/share'
import {
  DEFAULT_OPTIONS,
  MAX_LINES,
  computeDiff,
  splitLines,
  toSideBySide,
  toUnifiedDiff,
  type DiffOptions,
  type DiffRow,
  type Segment,
} from '../../../utils/textDiff'

const SAMPLE_A = `function greet(name) {
  console.log("Hello, " + name);
  return name;
}`

const SAMPLE_B = `function greet(name, greeting = "Hello") {
  console.log(greeting + ", " + name + "!");
  return { name, greeting };
}`

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent'
const TEXTAREA = 'textarea-base h-48 whitespace-pre overflow-auto'

type View = 'unified' | 'split'

const OPTION_DEFS: ReadonlyArray<{ key: keyof DiffOptions; label: string }> = [
  { key: 'ignoreWhitespace', label: 'Ignore whitespace' },
  { key: 'ignoreTrailing', label: 'Ignore trailing spaces' },
  { key: 'ignoreCase', label: 'Ignore case' },
]

const ROW_TINT = { add: 'bg-emerald-500/10', del: 'bg-rose-500/10', same: '' } as const
const WORD_TINT = { add: 'bg-emerald-500/30', del: 'bg-rose-500/30' } as const
const MARK = { add: '+', del: '−', same: ' ' } as const
const MARK_LABEL = { add: 'added', del: 'removed', same: 'unchanged' } as const

function LineText({ row }: { row: DiffRow }) {
  if (row.type !== 'same' && row.segments) {
    const tint = WORD_TINT[row.type]
    return (
      <>
        {row.segments.map((s: Segment, i) =>
          s.changed ? (
            <mark key={i} className={`${tint} rounded-sm text-bright`}>{s.text}</mark>
          ) : (
            <span key={i}>{s.text}</span>
          ),
        )}
      </>
    )
  }
  return <>{row.text}</>
}

function Marker({ type }: { type: DiffRow['type'] }) {
  return (
    <td className="w-5 select-none px-1 text-center font-bold text-bright">
      <span aria-hidden="true">{MARK[type]}</span>
      <span className="sr-only">{MARK_LABEL[type]}: </span>
    </td>
  )
}

const NUM = 'w-10 select-none px-2 text-right tabular-nums text-dim'

function UnifiedTable({ rows, current }: { rows: DiffRow[]; current: number }) {
  const seen = new Set<number>()
  return (
    <table className="w-full min-w-max border-collapse font-mono text-xs leading-relaxed">
      <caption className="sr-only">Unified diff</caption>
      <tbody>
        {rows.map((r, i) => {
          const first = r.group >= 0 && !seen.has(r.group)
          if (first) seen.add(r.group)
          return (
            <tr
              key={i}
              id={first ? `td-change-${r.group}` : undefined}
              className={`${ROW_TINT[r.type]} ${r.group === current ? 'shadow-[inset_3px_0_0_0_var(--color-accent)]' : ''}`}
            >
              <td className={NUM}>{r.oldNo ?? ''}</td>
              <td className={NUM}>{r.newNo ?? ''}</td>
              <Marker type={r.type} />
              <td className="whitespace-pre pr-4 text-bright">
                <LineText row={r} />
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

function SplitTable({ rows, current }: { rows: DiffRow[]; current: number }) {
  const side = useMemo(() => toSideBySide(rows), [rows])
  const seen = new Set<number>()
  return (
    <table className="w-full min-w-max border-collapse font-mono text-xs leading-relaxed">
      <caption className="sr-only">Side-by-side diff: original on the left, changed on the right</caption>
      <tbody>
        {side.map((s, i) => {
          const first = s.group >= 0 && !seen.has(s.group)
          if (first) seen.add(s.group)
          const l = s.left
          const r = s.right
          return (
            <tr key={i} id={first ? `td-change-${s.group}` : undefined} className={s.group === current ? 'bg-accent/5' : ''}>
              <td className={`${NUM} ${l ? ROW_TINT[l.type] : ''}`}>{l?.oldNo ?? ''}</td>
              {l ? <Marker type={l.type} /> : <td className="w-5" />}
              <td className={`min-w-[16rem] whitespace-pre pr-4 text-bright ${l ? ROW_TINT[l.type] : ''}`}>
                {l && <LineText row={l} />}
              </td>
              <td className={`${NUM} border-l border-border/70 ${r ? ROW_TINT[r.type] : ''}`}>{r?.newNo ?? ''}</td>
              {r ? <Marker type={r.type} /> : <td className="w-5" />}
              <td className={`min-w-[16rem] whitespace-pre pr-4 text-bright ${r ? ROW_TINT[r.type] : ''}`}>
                {r && <LineText row={r} />}
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

function lineCountLabel(text: string) {
  const n = splitLines(text).length
  return `${n.toLocaleString('en-US')} ${n === 1 ? 'line' : 'lines'}`
}

export default function TextDiff() {
  const [textA, setTextA] = useState('')
  const [textB, setTextB] = useState('')
  const [options, setOptions] = useState<DiffOptions>(DEFAULT_OPTIONS)
  const [view, setView] = useState<View>('unified')
  const [current, setCurrent] = useState(-1)

  // A "Pipe to Text Diff" link carries the text in the URL hash; it becomes the original side.
  useEffect(() => {
    const shared = readHashData<unknown>()
    if (typeof shared === 'string' && shared) setTextA(shared)
  }, [])

  const deferredA = useDeferredValue(textA)
  const deferredB = useDeferredValue(textB)
  const result = useMemo(() => computeDiff(deferredA, deferredB, options), [deferredA, deferredB, options])
  const patch = useMemo(() => (result.ok ? toUnifiedDiff(result.rows) : ''), [result])

  const isEmpty = textA === '' && textB === ''
  const changes = result.ok ? result.stats.changes : 0

  const goTo = (index: number) => {
    if (changes === 0) return
    const next = ((index % changes) + changes) % changes
    setCurrent(next)
    document.getElementById(`td-change-${next}`)?.scrollIntoView({ block: 'center', behavior: 'auto' })
  }

  const swap = () => {
    setTextA(textB)
    setTextB(textA)
    setCurrent(-1)
  }
  const clear = () => {
    setTextA('')
    setTextB('')
    setCurrent(-1)
  }
  const loadExample = () => {
    setTextA(SAMPLE_A)
    setTextB(SAMPLE_B)
    setCurrent(-1)
  }
  const toggleOption = (key: keyof DiffOptions) => {
    setOptions(o => ({ ...o, [key]: !o[key] }))
    setCurrent(-1)
  }

  const downloadPatch = () => {
    const blob = new Blob([patch], { type: 'text/x-diff;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'changes.patch'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  let summary = ''
  if (result.ok && !isEmpty) {
    const { added, removed, similarity, changes: n } = result.stats
    summary =
      n === 0
        ? 'No differences found. Both sides match line for line.'
        : `${n} ${n === 1 ? 'change' : 'changes'}: +${added} added, −${removed} removed, ${similarity}% similar.`
  } else if (!result.ok) {
    summary = 'Input is too large to compare.'
  } else {
    summary = 'Paste text on both sides to compare.'
  }

  return (
    <ToolLayout
      title="Text Diff Checker"
      description="Compare two texts line by line, with word-level highlights, a unified or side-by-side view and a patch you can copy."
      tag="diff"
    >
      <div className="space-y-5">
        <SectionPanel
          title="Compare"
          dot="bg-accent"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={loadExample} className="btn-ghost text-xs">Load example</button>
              <button type="button" onClick={swap} className="btn-ghost inline-flex items-center gap-1.5 text-xs" aria-label="Swap original and modified">
                <ArrowLeftRight size={13} aria-hidden="true" /> Swap
              </button>
              <button type="button" onClick={clear} className="btn-ghost text-xs">Clear</button>
            </div>
          }
        >
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="min-w-0">
              <TextAreaField
                label="Original (A)"
                value={textA}
                onChange={v => { setTextA(v); setCurrent(-1) }}
                className={TEXTAREA}
                placeholder="Paste or drop the original text here"
                showClearButton={false}
              />
              <p className="mt-1 text-[11px] text-dim">{lineCountLabel(textA)}</p>
            </div>
            <div className="min-w-0">
              <TextAreaField
                label="Modified (B)"
                value={textB}
                onChange={v => { setTextB(v); setCurrent(-1) }}
                className={TEXTAREA}
                placeholder="Paste or drop the changed text here"
                showClearButton={false}
              />
              <p className="mt-1 text-[11px] text-dim">{lineCountLabel(textB)}</p>
            </div>
          </div>
          <fieldset className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border/70 pt-3">
            <legend className="sr-only">Comparison options</legend>
            {OPTION_DEFS.map(o => (
              <label key={o.key} className="inline-flex cursor-pointer items-center gap-2 text-xs text-dim">
                <input
                  type="checkbox"
                  checked={options[o.key]}
                  onChange={() => toggleOption(o.key)}
                  className={`h-4 w-4 accent-accent ${FOCUS}`}
                />
                {o.label}
              </label>
            ))}
          </fieldset>
        </SectionPanel>

        <div aria-live="polite" className="flex flex-wrap items-center gap-2 text-xs text-dim" data-testid="diff-status">
          {result.ok && !isEmpty && result.stats.changes === 0 ? (
            <CheckCircle2 size={14} className="text-emerald-500" aria-hidden="true" />
          ) : !result.ok ? (
            <AlertTriangle size={14} className="text-rose-500" aria-hidden="true" />
          ) : (
            <FileDiff size={14} aria-hidden="true" />
          )}
          <span className={isEmpty ? '' : 'text-bright'}>{summary}</span>
        </div>

        {!result.ok && (
          <div role="alert" className="flex items-start gap-2 rounded-lg border border-rose-500/50 bg-rose-500/10 px-3 py-2.5 text-xs text-bright">
            <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-medium">Too much text to diff in the browser</p>
              <p className="mt-0.5 text-dim">{result.error}</p>
            </div>
          </div>
        )}

        {result.ok && isEmpty && (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border px-4 py-10 text-center text-xs text-dim">
            <FileDiff size={22} className="text-accent" aria-hidden="true" />
            <p className="max-w-md">
              Paste an original and a changed text above, or drop a text file onto either box. The differences appear here as you type.
            </p>
            <button type="button" onClick={loadExample} className="btn-primary">Try an example</button>
          </div>
        )}

        {result.ok && !isEmpty && (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatCard label="Added" value={`+${result.stats.added}`} valueClassName="text-lg font-semibold tabular-nums" />
              <StatCard label="Removed" value={`−${result.stats.removed}`} valueClassName="text-lg font-semibold tabular-nums" />
              <StatCard label="Unchanged" value={result.stats.unchanged} valueClassName="text-lg font-semibold tabular-nums" />
              <StatCard label="Similarity" value={`${result.stats.similarity}%`} valueClassName="text-lg font-semibold tabular-nums" />
            </div>

            <SectionPanel
              title="Differences"
              dot="bg-accent"
              extra={
                <div className="flex flex-wrap items-center gap-2">
                  <div role="group" aria-label="Diff view" className="flex items-center gap-1">
                    {(['unified', 'split'] as const).map(v => (
                      <button
                        key={v}
                        type="button"
                        aria-pressed={view === v}
                        onClick={() => setView(v)}
                        className={`${view === v ? 'btn-primary' : 'btn-ghost'} text-xs`}
                      >
                        {v === 'unified' ? 'Unified' : 'Side by side'}
                      </button>
                    ))}
                  </div>
                  <div role="group" aria-label="Jump between changes" className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => goTo(current < 0 ? changes - 1 : current - 1)}
                      disabled={changes === 0}
                      aria-label="Previous change"
                      className={`btn-ghost p-1.5 ${FOCUS}`}
                    >
                      <ArrowUp size={14} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => goTo(current + 1)}
                      disabled={changes === 0}
                      aria-label="Next change"
                      className={`btn-ghost p-1.5 ${FOCUS}`}
                    >
                      <ArrowDown size={14} aria-hidden="true" />
                    </button>
                    <span className="text-[11px] tabular-nums text-dim" aria-live="polite">
                      {changes > 0 && current >= 0 ? `${current + 1} / ${changes}` : ''}
                    </span>
                  </div>
                </div>
              }
            >
              {result.stats.changes === 0 ? (
                <p className="py-4 text-center text-xs text-dim">The two texts are identical with the current options.</p>
              ) : (
                <div
                  className="-mx-4 -my-3 max-h-[28rem] overflow-auto bg-bg"
                  tabIndex={0}
                  role="region"
                  aria-label="Diff result"
                  data-testid="diff-result"
                >
                  {view === 'unified' ? (
                    <UnifiedTable rows={result.rows} current={current} />
                  ) : (
                    <SplitTable rows={result.rows} current={current} />
                  )}
                </div>
              )}
            </SectionPanel>

            {result.stats.changes > 0 && (
              <div className="space-y-2">
                <OutputPanel
                  label="Unified diff (patch)"
                  value={patch}
                  language="text"
                  heightClass="min-h-[100px] max-h-[260px]"
                />
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={downloadPatch} className={`btn-ghost inline-flex items-center gap-1.5 text-xs ${FOCUS}`}>
                    <Download size={13} aria-hidden="true" /> Download .patch
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        <p className="text-[11px] text-dim">
          Runs entirely in your browser. Up to {MAX_LINES.toLocaleString('en-US')} lines per side.
        </p>
      </div>
    </ToolLayout>
  )
}
