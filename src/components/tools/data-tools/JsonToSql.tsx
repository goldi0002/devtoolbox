import { useDeferredValue, useMemo, useState } from 'react'
import ToolLayout from '../../ToolLayout'
import CodeInput from '../../CodeInput'
import CodeBlock from '../../CodeBlock'
import { navTools as tools } from '../../../tools/navIndex'
import { AlertTriangle, CheckCircle2, CircleDashed, Download, Info } from 'lucide-react'
import {
  DEFAULT_OPTIONS,
  DIALECTS,
  SAMPLE_JSON,
  BATCH_SIZE,
  downloadName,
  formatBytes,
  generateSql,
  type SqlOptions,
} from '../../../utils/jsonToSql'

/** Fixed pane height so the editor and the output stay level and long scripts scroll inside them. */
const PANE_HEIGHT = 420
const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent'
const CHECKBOX =
  'flex items-center gap-2 text-xs text-dim hover:text-bright cursor-pointer px-2.5 py-1.5 rounded-lg bg-muted/40 focus-within:ring-2 focus-within:ring-accent'

type ToggleKey = 'includeCreate' | 'includeInsert' | 'includeDrop' | 'transaction' | 'batch' | 'normalizeNames'

const TOGGLES: ReadonlyArray<{ key: ToggleKey; label: string; title: string }> = [
  { key: 'includeCreate', label: 'CREATE TABLE', title: 'Write the table definition' },
  { key: 'includeInsert', label: 'INSERT', title: 'Write the rows as INSERT statements' },
  { key: 'includeDrop', label: 'DROP TABLE', title: 'Write DROP TABLE IF EXISTS before CREATE TABLE' },
  { key: 'transaction', label: 'Transaction', title: 'Wrap the script in BEGIN and COMMIT' },
  { key: 'batch', label: 'Batch inserts', title: `Combine up to ${BATCH_SIZE} rows into one multi-row INSERT (not used for Oracle)` },
  { key: 'normalizeNames', label: 'Snake-case names', title: 'Lowercase table and column names and replace other characters with underscores' },
]

function segmentClass(active: boolean) {
  return `px-3 py-1.5 text-sm rounded-md font-medium transition-colors ${FOCUS} ${
    active ? 'bg-accent text-accent-fg shadow-soft' : 'text-dim hover:text-bright'
  }`
}

function Chip({ label, value }: { label: string; value: string | number }) {
  return (
    <span className="inline-flex items-baseline gap-1.5 rounded-full bg-muted/40 px-2.5 py-1 text-xs text-dim">
      {label}
      <strong className="font-semibold text-bright">{typeof value === 'number' ? value.toLocaleString('en-US') : value}</strong>
    </span>
  )
}

export default function JsonToSql() {
  const [input, setInput] = useState(SAMPLE_JSON)
  const [options, setOptions] = useState<SqlOptions>(DEFAULT_OPTIONS)
  // Typing stays responsive on large pastes: the conversion runs on the deferred copy.
  const deferredInput = useDeferredValue(input)

  const meta = tools.find((t) => t.slug === 'json-to-sql')

  const setOption = <K extends keyof SqlOptions>(key: K, value: SqlOptions[K]) =>
    setOptions((prev) => ({ ...prev, [key]: value }))

  const result = useMemo(() => generateSql(deferredInput, options), [deferredInput, options])
  const converting = deferredInput !== input
  const dialectLabel = DIALECTS.find((d) => d.value === options.dialect)?.label ?? ''

  const failed = result.ok === false
  const empty = result.ok === 'empty'
  const error = result.ok === false ? result.error : null
  const sql = result.ok === true ? result.sql : ''

  const download = () => {
    if (result.ok !== true) return
    const url = URL.createObjectURL(new Blob([result.sql], { type: 'application/sql;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = downloadName(result.table, options.dialect)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const chipTone = empty ? 'border-border' : failed ? 'border-rose-500/50 bg-rose-500/10' : 'border-emerald-500/50 bg-emerald-500/10'
  const chipText = converting
    ? 'Converting…'
    : empty
      ? 'Empty'
      : failed
        ? error?.line
          ? `Invalid input · line ${error.line}${error.column ? `, column ${error.column}` : ''}`
          : 'Cannot convert'
        : result.ok === true
          ? `Valid JSON · ${result.stats.rows.toLocaleString('en-US')} ${result.stats.rows === 1 ? 'row' : 'rows'}, ${result.stats.columns} ${result.stats.columns === 1 ? 'column' : 'columns'}`
          : ''

  return (
    <ToolLayout
      title={meta?.name || 'JSON to SQL Schema & Query Converter'}
      description={meta?.description || 'Convert JSON objects and arrays into SQL CREATE TABLE and INSERT statements.'}
      tag="SQL"
    >
      <div className="space-y-4">
        {/* Toolbar */}
        <div className="space-y-3 p-3 bg-surface rounded-xl shadow-soft">
          <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
            <div>
              <div className="mb-1 text-[11px] font-medium text-dim" id="dialect-label">
                SQL dialect
              </div>
              <div role="group" aria-labelledby="dialect-label" className="inline-flex flex-wrap rounded-lg bg-muted/40 p-1 gap-1">
                {DIALECTS.map((d) => (
                  <button
                    key={d.value}
                    type="button"
                    aria-pressed={options.dialect === d.value}
                    onClick={() => setOption('dialect', d.value)}
                    className={segmentClass(options.dialect === d.value)}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="block">
              <span className="mb-1 block text-[11px] font-medium text-dim">Table name</span>
              <input
                type="text"
                value={options.tableName}
                onChange={(e) => setOption('tableName', e.target.value)}
                placeholder="users"
                spellCheck={false}
                autoComplete="off"
                maxLength={128}
                className={`w-40 rounded-lg border border-border bg-bg px-3 py-1.5 font-mono text-sm text-bright ${FOCUS}`}
              />
            </label>
          </div>

          <div role="group" aria-label="Script options" className="flex flex-wrap items-center gap-2">
            {TOGGLES.map((t) => (
              <label key={t.key} className={CHECKBOX} title={t.title}>
                <input
                  type="checkbox"
                  checked={options[t.key]}
                  onChange={(e) => setOption(t.key, e.target.checked)}
                  className="accent-accent"
                />
                {t.label}
              </label>
            ))}
          </div>
        </div>

        {/* Input / output */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          <div className="min-w-0">
            <CodeInput
              value={input}
              onChange={setInput}
              language="json"
              label="JSON input"
              placeholder="Paste a JSON array of objects (or one object) here"
              minHeight={`${PANE_HEIGHT}px`}
              maxHeight={`${PANE_HEIGHT}px`}
              sampleValue={SAMPLE_JSON}
              sampleLabel="Load sample"
              uploadAccept=".json,.txt"
            />

            <div aria-live="polite" className="mt-2 space-y-1.5 px-1">
              <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs text-bright ${chipTone}`}>
                {empty || converting ? (
                  <CircleDashed size={12} aria-hidden="true" />
                ) : failed ? (
                  <AlertTriangle size={12} className="text-rose-500" aria-hidden="true" />
                ) : (
                  <CheckCircle2 size={12} className="text-emerald-500" aria-hidden="true" />
                )}
                {chipText}
              </span>
              {error && !converting && (
                <div className="space-y-1 text-xs">
                  <p className="break-words text-bright">{error.message}</p>
                  {error.excerpt && (
                    <pre className="overflow-x-auto rounded-md bg-muted/40 px-2 py-1 font-mono text-[11px] text-bright whitespace-pre-wrap break-all">
                      {error.line ? `${error.line} | ` : ''}
                      {error.excerpt}
                    </pre>
                  )}
                  {error.hint && <p className="break-words text-dim">{error.hint}</p>}
                </div>
              )}
              {empty && <p className="text-xs text-dim">Paste a JSON array of objects, upload a file or load the sample to see the SQL here.</p>}
            </div>
          </div>

          <div className="min-w-0 lg:sticky lg:top-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {result.ok === true ? (
                  <>
                    <Chip label="Rows" value={result.stats.rows} />
                    <Chip label="Columns" value={result.stats.columns} />
                    <Chip label="Statements" value={result.stats.statements} />
                    <Chip label="Size" value={formatBytes(result.stats.bytes)} />
                  </>
                ) : (
                  <span className="text-xs text-dim">{dialectLabel} script</span>
                )}
              </div>
              <button
                type="button"
                onClick={download}
                disabled={result.ok !== true}
                className={`btn-ghost text-xs disabled:opacity-50 disabled:cursor-not-allowed ${FOCUS}`}
              >
                <Download size={13} aria-hidden="true" />
                Download .sql
              </button>
            </div>
            {sql ? (
              <CodeBlock
                code={sql}
                language="sql"
                label={`${dialectLabel} SQL output`}
                status="ready"
                minHeight={`${PANE_HEIGHT - 20}px`}
                maxHeight={`${PANE_HEIGHT - 20}px`}
              />
            ) : (
              <div
                role="region"
                aria-label={`${dialectLabel} SQL output`}
                className="flex items-center justify-center rounded-xl bg-surface p-6 text-center text-sm text-dim shadow-soft"
                style={{ minHeight: PANE_HEIGHT - 20 }}
              >
                {failed ? 'Fix the problem described under the input to see the SQL.' : 'The generated SQL appears here as you type.'}
              </div>
            )}
          </div>
        </div>

        {/* Inferred schema */}
        {result.ok === true && (
          <section aria-labelledby="schema-heading" className="rounded-xl bg-surface p-3 shadow-soft">
            <h2 id="schema-heading" className="mb-2 text-sm font-semibold text-bright">
              Inferred columns <span className="font-normal text-dim">for {result.table}</span>
            </h2>
            <div role="region" aria-label="Inferred columns table" tabIndex={0} className={`overflow-x-auto rounded-md ${FOCUS}`}>
              <table className="w-full min-w-[480px] text-left text-xs">
                <thead>
                  <tr className="border-b border-border/70 text-dim">
                    <th scope="col" className="py-1.5 pr-3 font-medium">Column</th>
                    <th scope="col" className="py-1.5 pr-3 font-medium">{dialectLabel} type</th>
                    <th scope="col" className="py-1.5 pr-3 font-medium">Nullable</th>
                    <th scope="col" className="py-1.5 font-medium">Values</th>
                  </tr>
                </thead>
                <tbody>
                  {result.columns.map((c) => (
                    <tr key={c.source} className="border-b border-border/40 last:border-0">
                      <th scope="row" className="py-1.5 pr-3 font-mono font-normal text-bright">
                        {c.name}
                        {c.primaryKey && <span className="ml-1.5 rounded bg-accent/15 px-1 py-0.5 text-[10px] font-semibold text-bright">PK</span>}
                        {c.name !== c.source && <span className="ml-1.5 text-dim">from “{c.source}”</span>}
                      </th>
                      <td className="py-1.5 pr-3 font-mono text-bright">{c.sqlType}</td>
                      <td className="py-1.5 pr-3 text-dim">{c.nullable ? 'Yes' : 'No'}</td>
                      <td className="py-1.5 text-dim">
                        {c.filled.toLocaleString('en-US')} of {result.stats.rows.toLocaleString('en-US')}
                        {c.mixed ? ' · mixed types' : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {result.ok === true && result.notes.length > 0 && (
          <ul className="space-y-1.5">
            {result.notes.map((note) => (
              <li key={note} className="flex items-start gap-2 text-xs text-dim">
                <Info size={14} className="mt-px shrink-0 text-accent" aria-hidden="true" />
                <span className="min-w-0 break-words">{note}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </ToolLayout>
  )
}
