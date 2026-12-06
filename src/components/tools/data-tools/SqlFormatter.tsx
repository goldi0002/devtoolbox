import { useDeferredValue, useMemo, useState } from 'react'
import ToolLayout from '../../ToolLayout'
import CodeInput from '../../CodeInput'
import CodeBlock from '../../CodeBlock'
import { navTools as tools } from '../../../tools/navIndex'
import { AlertTriangle, CheckCircle2, CircleDashed, Download } from 'lucide-react'
import {
  DEFAULT_FORMAT_OPTIONS,
  MAX_SQL_CHARS,
  SAMPLE_SQLS,
  downloadName,
  formatBytes,
  formatSqlText,
  minifySqlText,
  type KeywordCase,
} from '../../../utils/sqlFormatter'

/** Fixed pane height so the editor and the output stay level and long scripts scroll inside them. */
const PANE_HEIGHT = 420
const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent'
const CHECKBOX =
  'flex items-center gap-2 text-xs text-dim hover:text-bright cursor-pointer px-2.5 py-1.5 rounded-lg bg-muted/40 focus-within:ring-2 focus-within:ring-accent'

type Mode = 'format' | 'minify'
type IndentChoice = '2' | '4' | 'tab'

const MODES: ReadonlyArray<{ value: Mode; label: string }> = [
  { value: 'format', label: 'Format' },
  { value: 'minify', label: 'Minify' },
]
const CASES: ReadonlyArray<{ value: KeywordCase; label: string; title: string }> = [
  { value: 'upper', label: 'UPPER', title: 'Write keywords in capitals' },
  { value: 'lower', label: 'lower', title: 'Write keywords in lower case' },
  { value: 'preserve', label: 'Keep', title: 'Leave keywords as typed' },
]
const INDENTS: ReadonlyArray<{ value: IndentChoice; label: string }> = [
  { value: '2', label: '2 spaces' },
  { value: '4', label: '4 spaces' },
  { value: 'tab', label: 'Tab' },
]

function segmentClass(active: boolean, disabled = false) {
  return `px-3 py-1.5 text-sm rounded-md font-medium transition-colors ${FOCUS} ${
    active ? 'bg-accent text-accent-fg shadow-soft' : 'text-dim hover:text-bright'
  } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`
}

function Chip({ label, value }: { label: string; value: string | number }) {
  return (
    <span className="inline-flex items-baseline gap-1.5 rounded-full bg-muted/40 px-2.5 py-1 text-xs text-dim">
      {label}
      <strong className="font-semibold text-bright">{typeof value === 'number' ? value.toLocaleString('en-US') : value}</strong>
    </span>
  )
}

function Segmented<T extends string>({
  label,
  id,
  value,
  options,
  onChange,
  disabled = false,
}: {
  label: string
  id: string
  value: T
  options: ReadonlyArray<{ value: T; label: string; title?: string }>
  onChange: (v: T) => void
  disabled?: boolean
}) {
  return (
    <div>
      <div className="mb-1 text-[11px] font-medium text-dim" id={id}>
        {label}
      </div>
      <div role="group" aria-labelledby={id} className="inline-flex flex-wrap rounded-lg bg-muted/40 p-1 gap-1">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            title={o.title}
            disabled={disabled}
            aria-pressed={value === o.value}
            onClick={() => onChange(o.value)}
            className={segmentClass(value === o.value, disabled)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

export default function SqlFormatter() {
  const [input, setInput] = useState<string>(SAMPLE_SQLS[0].sql)
  const [mode, setMode] = useState<Mode>('format')
  const [keywordCase, setKeywordCase] = useState<KeywordCase>(DEFAULT_FORMAT_OPTIONS.keywordCase)
  const [indent, setIndent] = useState<IndentChoice>('2')
  const [breakLogic, setBreakLogic] = useState(DEFAULT_FORMAT_OPTIONS.breakLogic)
  // Typing stays responsive on large pastes: the work runs on the deferred copy.
  const deferred = useDeferredValue(input)
  const working = deferred !== input

  const meta = tools.find((t) => t.slug === 'sql-formatter')

  const result = useMemo(
    () =>
      mode === 'minify'
        ? minifySqlText(deferred)
        : formatSqlText(deferred, {
            keywordCase,
            useTabs: indent === 'tab',
            indentSize: indent === 'tab' ? 2 : Number(indent),
            breakLogic,
          }),
    [deferred, mode, keywordCase, indent, breakLogic],
  )

  const empty = !deferred.trim()
  const output = result.text
  const hasOutput = output.length > 0
  const bytes = useMemo(() => (hasOutput ? new TextEncoder().encode(output).length : 0), [output, hasOutput])
  const savedPct = deferred.length && mode === 'minify' ? Math.max(0, Math.round((1 - output.length / deferred.length) * 100)) : null

  const download = () => {
    if (!hasOutput) return
    const url = URL.createObjectURL(new Blob([output + '\n'], { type: 'application/sql;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = downloadName(mode)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const plural = (n: number, one: string, many: string) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`
  const warn = !working && !empty && (result.tooLarge || result.warnings.length > 0 || result.unchanged)
  const statusText = working
    ? 'Working…'
    : empty
      ? 'Empty'
      : result.tooLarge
        ? `Too large · ${deferred.length.toLocaleString('en-US')} characters, limit ${MAX_SQL_CHARS.toLocaleString('en-US')}`
        : `${mode === 'minify' ? 'Minified' : 'Formatted'} · ${plural(result.lines, 'line', 'lines')}, ${plural(result.statements, 'statement', 'statements')}${
            result.warnings.length ? ' · check notes' : ''
          }`
  const chipTone = working || empty ? 'border-border' : warn ? 'border-amber-500/60 bg-amber-500/10' : 'border-emerald-500/50 bg-emerald-500/10'
  const notes = result.tooLarge
    ? ['Paste a smaller query or split it into parts. Nothing was changed and nothing was sent anywhere.']
    : result.warnings

  return (
    <ToolLayout
      title={meta?.name || 'SQL Formatter & Prettifier'}
      description={meta?.description || 'Format, indent and minify SQL queries instantly in your browser.'}
      tag="SQL"
    >
      <div className="space-y-4">
        {/* Toolbar */}
        <div className="space-y-3 p-3 bg-surface rounded-xl shadow-soft">
          <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
            <Segmented label="Mode" id="sql-mode-label" value={mode} options={MODES} onChange={setMode} />
            <Segmented label="Keywords" id="sql-case-label" value={keywordCase} options={CASES} onChange={setKeywordCase} disabled={mode === 'minify'} />
            <Segmented label="Indent" id="sql-indent-label" value={indent} options={INDENTS} onChange={setIndent} disabled={mode === 'minify'} />
            <label className={`${CHECKBOX} ${mode === 'minify' ? 'opacity-50 cursor-not-allowed' : ''}`} title="Put AND and OR of WHERE, HAVING and ON conditions on their own lines">
              <input
                type="checkbox"
                checked={breakLogic}
                disabled={mode === 'minify'}
                onChange={(e) => setBreakLogic(e.target.checked)}
                className="accent-accent"
              />
              Break AND / OR
            </label>
          </div>

          <div role="group" aria-label="Sample queries" className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-dim">Samples</span>
            {SAMPLE_SQLS.map((sample) => (
              <button
                key={sample.name}
                type="button"
                onClick={() => setInput(sample.sql)}
                className={`px-2.5 py-1 text-xs rounded-lg bg-muted/40 text-dim hover:text-bright transition-colors ${FOCUS}`}
              >
                {sample.name}
              </button>
            ))}
          </div>
        </div>

        {/* Input / output */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          <div className="min-w-0">
            <CodeInput
              value={input}
              onChange={setInput}
              language="sql"
              label="Raw SQL input"
              placeholder="Paste a SQL query here (strings and comments are kept as written)"
              minHeight={`${PANE_HEIGHT}px`}
              maxHeight={`${PANE_HEIGHT}px`}
              uploadAccept=".sql,.txt"
            />

            <div aria-live="polite" className="mt-2 space-y-1.5 px-1">
              <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs text-bright ${chipTone}`}>
                {working || empty ? (
                  <CircleDashed size={12} aria-hidden="true" />
                ) : warn ? (
                  <AlertTriangle size={12} className="text-amber-600" aria-hidden="true" />
                ) : (
                  <CheckCircle2 size={12} className="text-emerald-500" aria-hidden="true" />
                )}
                {statusText}
              </span>
              {!working && notes.map((n) => (
                <p key={n} className="break-words text-xs text-bright">{n}</p>
              ))}
              {!working && !empty && !result.tooLarge && (
                <p className="text-xs text-dim">
                  Only whitespace and keyword case change. Strings, quoted names and {mode === 'minify' ? 'hint comments' : 'comments'} are kept as written. The query is not validated.
                </p>
              )}
              {empty && !working && <p className="text-xs text-dim">Paste a query, upload a .sql file or pick a sample.</p>}
            </div>
          </div>

          <div className="min-w-0 lg:sticky lg:top-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {hasOutput ? (
                  <>
                    <Chip label="Lines" value={result.lines} />
                    <Chip label="Statements" value={result.statements} />
                    <Chip label="Size" value={formatBytes(bytes)} />
                    {savedPct !== null && <Chip label="Saved" value={`${savedPct}%`} />}
                  </>
                ) : (
                  <span className="text-xs text-dim">{mode === 'minify' ? 'Minified' : 'Formatted'} SQL</span>
                )}
              </div>
              <button
                type="button"
                onClick={download}
                disabled={!hasOutput}
                className={`btn-ghost text-xs disabled:opacity-50 disabled:cursor-not-allowed ${FOCUS}`}
              >
                <Download size={13} aria-hidden="true" />
                Download .sql
              </button>
            </div>
            {hasOutput ? (
              <CodeBlock
                code={output}
                language="sql"
                label={mode === 'minify' ? 'Minified SQL output' : 'Formatted SQL output'}
                status="ready"
                minHeight={`${PANE_HEIGHT - 20}px`}
                maxHeight={`${PANE_HEIGHT - 20}px`}
              />
            ) : (
              <div
                role="region"
                aria-label={mode === 'minify' ? 'Minified SQL output' : 'Formatted SQL output'}
                className="flex items-center justify-center rounded-xl bg-surface p-6 text-center text-sm text-dim shadow-soft"
                style={{ minHeight: PANE_HEIGHT - 20 }}
              >
                {result.tooLarge ? 'The input is too large to process here.' : 'The result appears here as you type.'}
              </div>
            )}
          </div>
        </div>
      </div>
    </ToolLayout>
  )
}
