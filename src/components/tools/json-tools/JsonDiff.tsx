import { useDeferredValue, useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowLeftRight,
  Braces,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleDashed,
  Download,
  Search,
  Sparkles,
} from 'lucide-react'
import ToolLayout from '../../ToolLayout'
import CopyButton from '../../CopyButton'
import SectionPanel from '../../ui/SectionPanel'
import StatCard from '../../ui/StatCard'
import TextAreaField from '../../ui/TextAreaField'
import OutputPanel from '../../ui/OutputPanel'
import {
  MAX_CHARS,
  diffJson,
  filterChanges,
  formatChangeLine,
  formatJsonText,
  jsonType,
  parseJsonInput,
  summarizeChanges,
  toJsonPatch,
  type ChangeFilter,
  type ChangeKind,
  type JsonChange,
  type JsonValue,
  type ParseResult,
} from '../../../utils/jsonDiff'

const SAMPLE_LEFT = `{
  "name": "Ada",
  "age": 36,
  "tags": ["admin"],
  "address": { "city": "London", "zip": "N1" },
  "active": true,
  "nickname": null
}`

const SAMPLE_RIGHT = `{
  "name": "Ada",
  "age": 37,
  "tags": ["admin", "ops"],
  "address": { "zip": "N1", "city": "Cambridge" },
  "active": "yes",
  "id": 7
}`

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent'
const TEXTAREA = 'textarea-base h-56 whitespace-pre overflow-auto font-mono'
const SHOWN_ROWS = 200
const VALUE_LIMIT = 120

const KIND_LABEL: Record<ChangeKind, string> = {
  added: 'Added',
  removed: 'Removed',
  changed: 'Changed',
  'type-changed': 'Type changed',
}
const KIND_MARK: Record<ChangeKind, string> = { added: '+', removed: '−', changed: '~', 'type-changed': '~' }
const KIND_TINT: Record<ChangeKind, string> = {
  added: 'bg-emerald-500/10',
  removed: 'bg-rose-500/10',
  changed: 'bg-amber-500/10',
  'type-changed': 'bg-amber-500/10',
}
const KIND_BADGE: Record<ChangeKind, string> = {
  added: 'bg-emerald-500/25',
  removed: 'bg-rose-500/25',
  changed: 'bg-amber-500/25',
  'type-changed': 'bg-amber-500/25',
}
const KIND_EDGE: Record<ChangeKind, string> = {
  added: 'border-l-emerald-500',
  removed: 'border-l-rose-500',
  changed: 'border-l-amber-500',
  'type-changed': 'border-l-amber-500',
}

const FILTERS: ReadonlyArray<{ value: ChangeFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'added', label: 'Added' },
  { value: 'removed', label: 'Removed' },
  { value: 'changed', label: 'Changed' },
  { value: 'type-changed', label: 'Type' },
]

function lineCountLabel(text: string) {
  const n = text === '' ? 0 : text.split('\n').length
  return `${n.toLocaleString('en-US')} ${n === 1 ? 'line' : 'lines'}`
}

function parseSide(text: string): ParseResult {
  if (text.length > MAX_CHARS) {
    return { ok: false, error: `Too large to compare in the browser (limit ${MAX_CHARS.toLocaleString('en-US')} characters).` }
  }
  return parseJsonInput(text)
}

function ValidityChip({ text, parsed }: { text: string; parsed: ParseResult }) {
  const empty = text.trim() === ''
  const tone = empty ? 'border-border' : parsed.ok ? 'border-emerald-500/50 bg-emerald-500/10' : 'border-rose-500/50 bg-rose-500/10'
  return (
    <div className="mt-1.5 space-y-1">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-dim">
        <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-bright ${tone}`}>
          {empty ? (
            <CircleDashed size={12} aria-hidden="true" />
          ) : parsed.ok ? (
            <CheckCircle2 size={12} className="text-emerald-500" aria-hidden="true" />
          ) : (
            <AlertTriangle size={12} className="text-rose-500" aria-hidden="true" />
          )}
          {empty
            ? 'Empty'
            : parsed.ok
              ? `Valid JSON · ${jsonType(parsed.value)}`
              : parsed.line
                ? `Invalid JSON · line ${parsed.line}, column ${parsed.column}`
                : 'Invalid JSON'}
        </span>
        <span>{lineCountLabel(text)}</span>
      </div>
      {!empty && !parsed.ok && <p className="break-words text-[11px] text-bright">{parsed.error}</p>}
    </div>
  )
}

function TypeTag({ value }: { value: JsonValue }) {
  return (
    <span className="rounded border border-border px-1 text-[10px] uppercase tracking-wide text-dim">{jsonType(value)}</span>
  )
}

function ValueBlock({
  value,
  sign,
  tint,
  id,
  expanded,
  onToggle,
  label,
}: {
  value: JsonValue
  sign: string
  tint: string
  id: string
  expanded: boolean
  onToggle: (id: string) => void
  label: string
}) {
  const compact = JSON.stringify(value)
  const expandable = compact.length > VALUE_LIMIT
  const shown = expanded ? JSON.stringify(value, null, 2) : expandable ? `${compact.slice(0, VALUE_LIMIT)}…` : compact
  return (
    <div className={`min-w-0 rounded-md px-2 py-1.5 ${tint}`}>
      <div className="flex items-start gap-2">
        <span className="select-none font-bold text-bright" aria-hidden="true">{sign}</span>
        <span className="sr-only">{label}: </span>
        <pre className="min-w-0 flex-1 whitespace-pre-wrap break-all font-mono text-xs text-bright">{shown}</pre>
        <TypeTag value={value} />
      </div>
      {expandable && (
        <button
          type="button"
          onClick={() => onToggle(id)}
          aria-expanded={expanded}
          className={`mt-1 ml-5 text-[11px] text-dim underline hover:text-bright rounded ${FOCUS}`}
        >
          {expanded ? 'Show less' : 'Show full value'}
        </button>
      )}
    </div>
  )
}

function ChangeRow({
  change,
  expanded,
  onToggle,
}: {
  change: JsonChange
  expanded: Set<string>
  onToggle: (id: string) => void
}) {
  const base = `${change.kind}:${change.path}`
  const hasBefore = change.kind !== 'added'
  const hasAfter = change.kind !== 'removed'
  return (
    <li className={`border-l-4 px-3 py-2.5 ${KIND_EDGE[change.kind]} ${KIND_TINT[change.kind]}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className={`inline-flex items-center gap-1.5 rounded px-1.5 py-0.5 text-[11px] font-semibold text-bright ${KIND_BADGE[change.kind]}`}>
          <span aria-hidden="true" className="font-mono text-sm leading-none">{KIND_MARK[change.kind]}</span>
          {KIND_LABEL[change.kind]}
        </span>
        <code className="min-w-0 flex-1 break-all font-mono text-xs text-bright">{change.path}</code>
        <CopyButton text={change.path} label="path" aria-label={`Copy path ${change.path}`} />
      </div>
      <div className="mt-2 grid grid-cols-1 gap-1.5 md:grid-cols-2">
        {hasBefore && (
          <ValueBlock
            value={change.before as JsonValue}
            sign="−"
            tint="bg-rose-500/10"
            id={`${base}:before`}
            expanded={expanded.has(`${base}:before`)}
            onToggle={onToggle}
            label="Original"
          />
        )}
        {hasAfter && (
          <ValueBlock
            value={change.after as JsonValue}
            sign="+"
            tint="bg-emerald-500/10"
            id={`${base}:after`}
            expanded={expanded.has(`${base}:after`)}
            onToggle={onToggle}
            label="Changed"
          />
        )}
      </div>
    </li>
  )
}

export default function JsonDiff() {
  const [left, setLeft] = useState('')
  const [right, setRight] = useState('')
  const [ignoreArrayOrder, setIgnoreArrayOrder] = useState(false)
  const [nullEqualsMissing, setNullEqualsMissing] = useState(false)
  const [filter, setFilter] = useState<ChangeFilter>('all')
  const [query, setQuery] = useState('')
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set())
  const [showAll, setShowAll] = useState(false)
  const [showPatch, setShowPatch] = useState(false)

  const deferredLeft = useDeferredValue(left)
  const deferredRight = useDeferredValue(right)
  const parsedLeft = useMemo(() => parseSide(deferredLeft), [deferredLeft])
  const parsedRight = useMemo(() => parseSide(deferredRight), [deferredRight])

  const changes = useMemo(() => {
    if (!parsedLeft.ok || !parsedRight.ok) return null
    return diffJson(parsedLeft.value, parsedRight.value, { ignoreArrayOrder, nullEqualsMissing })
  }, [parsedLeft, parsedRight, ignoreArrayOrder, nullEqualsMissing])

  const counts = useMemo(() => (changes ? summarizeChanges(changes) : null), [changes])
  const visible = useMemo(() => (changes ? filterChanges(changes, filter, query) : []), [changes, filter, query])
  const shown = showAll ? visible : visible.slice(0, SHOWN_ROWS)
  const report = useMemo(() => visible.map(formatChangeLine).join('\n'), [visible])
  const patchAvailable = changes !== null && changes.length > 0 && !ignoreArrayOrder
  const patchText = useMemo(
    () => (patchAvailable && changes ? JSON.stringify(toJsonPatch(changes), null, 2) : ''),
    [patchAvailable, changes],
  )

  const isEmpty = left === '' && right === ''
  const total = changes?.length ?? 0

  const toggleExpanded = (id: string) =>
    setExpanded(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const swap = () => {
    setLeft(right)
    setRight(left)
  }
  const clear = () => {
    setLeft('')
    setRight('')
    setQuery('')
    setFilter('all')
    setExpanded(new Set())
  }
  const loadExample = () => {
    setLeft(SAMPLE_LEFT)
    setRight(SAMPLE_RIGHT)
    setFilter('all')
    setQuery('')
    setExpanded(new Set())
  }
  const formatBoth = () => {
    const l = formatJsonText(left)
    const r = formatJsonText(right)
    if (l !== null) setLeft(l)
    if (r !== null) setRight(r)
  }
  const canFormat = (formatJsonText(left) ?? left) !== left || (formatJsonText(right) ?? right) !== right

  const downloadPatch = () => {
    const blob = new Blob([patchText], { type: 'application/json-patch+json;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'changes.json-patch.json'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  let summary: string
  if (isEmpty) summary = 'Paste JSON on both sides to compare.'
  else if (!parsedLeft.ok && !parsedRight.ok) summary = 'Both documents need valid JSON before they can be compared.'
  else if (!parsedLeft.ok) summary = 'Original is not valid JSON yet.'
  else if (!parsedRight.ok) summary = 'Changed is not valid JSON yet.'
  else if (total === 0) summary = 'No differences. Both documents hold the same data.'
  else {
    const filtered = visible.length !== total
    summary = `${total} ${total === 1 ? 'change' : 'changes'}: +${counts?.added} added, −${counts?.removed} removed, ~${counts?.changed} changed, ${counts?.['type-changed']} type changed.${filtered ? ` Showing ${visible.length}.` : ''}`
  }

  const countFor = (kind: ChangeFilter) => (kind === 'all' ? total : (counts?.[kind] ?? 0))

  return (
    <ToolLayout
      title="JSON Diff"
      description="Compare two JSON documents by structure and see every change by path"
      tag="json"
    >
      <div className="space-y-5">
        <SectionPanel
          title="Compare"
          dot="bg-accent"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={loadExample} className="btn-ghost inline-flex items-center gap-1.5 text-xs">
                <Sparkles size={13} aria-hidden="true" /> Load example
              </button>
              <button type="button" onClick={formatBoth} disabled={!canFormat} className="btn-ghost inline-flex items-center gap-1.5 text-xs disabled:opacity-50">
                <Braces size={13} aria-hidden="true" /> Format both
              </button>
              <button type="button" onClick={swap} className="btn-ghost inline-flex items-center gap-1.5 text-xs" aria-label="Swap original and changed">
                <ArrowLeftRight size={13} aria-hidden="true" /> Swap
              </button>
              <button type="button" onClick={clear} disabled={isEmpty} className="btn-ghost text-xs disabled:opacity-50">Clear</button>
            </div>
          }
        >
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="min-w-0">
              <TextAreaField
                label="Original (left)"
                value={left}
                onChange={setLeft}
                className={TEXTAREA}
                placeholder='Paste or drop the original JSON, e.g. {"name": "Ada"}'
                showClearButton={false}
              />
              <ValidityChip text={left} parsed={parsedLeft} />
            </div>
            <div className="min-w-0">
              <TextAreaField
                label="Changed (right)"
                value={right}
                onChange={setRight}
                className={TEXTAREA}
                placeholder='Paste or drop the changed JSON, e.g. {"name": "Grace"}'
                showClearButton={false}
              />
              <ValidityChip text={right} parsed={parsedRight} />
            </div>
          </div>
          <fieldset className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border/70 pt-3">
            <legend className="sr-only">Comparison options</legend>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-dim">
              <input
                type="checkbox"
                checked={ignoreArrayOrder}
                onChange={e => setIgnoreArrayOrder(e.target.checked)}
                className={`h-4 w-4 accent-accent ${FOCUS}`}
              />
              Ignore array order
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-dim">
              <input
                type="checkbox"
                checked={nullEqualsMissing}
                onChange={e => setNullEqualsMissing(e.target.checked)}
                className={`h-4 w-4 accent-accent ${FOCUS}`}
              />
              Treat null and missing keys as equal
            </label>
            <span className="text-[11px] text-dim">Key order and whitespace are always ignored.</span>
          </fieldset>
        </SectionPanel>

        <div aria-live="polite" className="flex flex-wrap items-center gap-2 text-xs text-dim" data-testid="json-diff-status">
          {changes && total === 0 && !isEmpty ? (
            <CheckCircle2 size={14} className="text-emerald-500" aria-hidden="true" />
          ) : !isEmpty && (!parsedLeft.ok || !parsedRight.ok) ? (
            <AlertTriangle size={14} className="text-rose-500" aria-hidden="true" />
          ) : null}
          <span role="status" className={isEmpty ? '' : 'text-bright'}>{summary}</span>
        </div>

        {isEmpty && (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border px-4 py-10 text-center text-xs text-dim">
            <Braces size={22} className="text-accent" aria-hidden="true" />
            <p className="max-w-md">
              Paste an original and a changed JSON document above, or drop a .json file onto either box. Every added, removed and
              changed value is listed by its JSON path as you type.
            </p>
            <button type="button" onClick={loadExample} className="btn-primary">Try an example</button>
          </div>
        )}

        {changes && counts && !isEmpty && (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatCard label="Added" value={`+${counts.added}`} valueClassName="text-lg font-semibold tabular-nums" />
              <StatCard label="Removed" value={`−${counts.removed}`} valueClassName="text-lg font-semibold tabular-nums" />
              <StatCard label="Changed" value={`~${counts.changed}`} valueClassName="text-lg font-semibold tabular-nums" />
              <StatCard label="Type changed" value={counts['type-changed']} valueClassName="text-lg font-semibold tabular-nums" />
            </div>

            <SectionPanel
              title="Changes"
              dot="bg-accent"
              action={
                total > 0 ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <CopyButton text={report} label="Copy changes" disabled={visible.length === 0} aria-label="Copy changes" />
                    <button
                      type="button"
                      onClick={() => setShowPatch(v => !v)}
                      aria-expanded={showPatch}
                      disabled={!patchAvailable}
                      title={ignoreArrayOrder ? 'A JSON Patch needs positional array comparison. Turn off "Ignore array order".' : undefined}
                      className="btn-ghost inline-flex items-center gap-1.5 text-xs disabled:opacity-50"
                    >
                      {showPatch && patchAvailable ? <ChevronUp size={13} aria-hidden="true" /> : <ChevronDown size={13} aria-hidden="true" />}
                      JSON Patch
                    </button>
                    <button
                      type="button"
                      onClick={downloadPatch}
                      disabled={!patchAvailable}
                      title={ignoreArrayOrder ? 'A JSON Patch needs positional array comparison. Turn off "Ignore array order".' : undefined}
                      className="btn-ghost inline-flex items-center gap-1.5 text-xs disabled:opacity-50"
                    >
                      <Download size={13} aria-hidden="true" /> Download patch
                    </button>
                  </div>
                ) : undefined
              }
            >
              {total === 0 ? (
                <div className="flex flex-col items-center gap-1 py-6 text-center">
                  <CheckCircle2 size={22} className="text-emerald-500" aria-hidden="true" />
                  <p className="text-sm font-medium text-bright">No differences</p>
                  <p className="text-xs text-dim">Both documents hold the same data with the current options.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <div role="group" aria-label="Filter changes by kind" className="flex flex-wrap items-center gap-1.5">
                      {FILTERS.map(f => (
                        <button
                          key={f.value}
                          type="button"
                          aria-pressed={filter === f.value}
                          onClick={() => setFilter(f.value)}
                          className={`${filter === f.value ? 'btn-primary' : 'btn-ghost'} text-xs ${FOCUS}`}
                        >
                          {f.label} <span className="tabular-nums opacity-80">{countFor(f.value)}</span>
                        </button>
                      ))}
                    </div>
                    <div className="relative min-w-[12rem] flex-1 sm:max-w-xs sm:ml-auto">
                      <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-dim" aria-hidden="true" />
                      <input
                        type="text"
                        value={query}
                        onChange={e => setQuery(e.target.value)}
                        aria-label="Filter changes by path"
                        placeholder="Filter by path, e.g. address"
                        spellCheck={false}
                        autoComplete="off"
                        className={`w-full rounded-lg border border-border bg-bg py-1.5 pl-8 pr-2 text-xs font-mono text-bright placeholder:text-dim ${FOCUS}`}
                      />
                    </div>
                  </div>

                  {visible.length === 0 ? (
                    <p className="py-4 text-center text-xs text-dim">No changes match this filter.</p>
                  ) : (
                    <ul
                      data-testid="json-diff-changes"
                      className="divide-y divide-border/70 overflow-hidden rounded-lg border border-border/70"
                    >
                      {shown.map(change => (
                        <ChangeRow key={`${change.kind}:${change.path}`} change={change} expanded={expanded} onToggle={toggleExpanded} />
                      ))}
                    </ul>
                  )}

                  {visible.length > shown.length && (
                    <div className="text-center">
                      <button type="button" onClick={() => setShowAll(true)} className="btn-ghost text-xs">
                        Show all {visible.length.toLocaleString('en-US')} changes
                      </button>
                    </div>
                  )}
                </div>
              )}
            </SectionPanel>

            {showPatch && patchAvailable && (
              <OutputPanel label="JSON Patch (RFC 6902)" value={patchText} language="json" heightClass="min-h-[100px] max-h-[260px]" />
            )}
          </>
        )}

        <p className="text-[11px] text-dim">
          Runs entirely in your browser. Up to {MAX_CHARS.toLocaleString('en-US')} characters per side.
        </p>
      </div>
    </ToolLayout>
  )
}
