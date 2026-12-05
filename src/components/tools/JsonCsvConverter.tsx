import { useMemo, useState } from 'react'
import ToolLayout from '../ToolLayout'
import CopyButton from '../CopyButton'
import FileDropzone from '../ui/FileDropzone'
import StatCard from '../ui/StatCard'
import { jsonToCsv, csvToJson, detectDelimiter } from '../../utils/jsonCsv'
import {
  analyzeCsvInput,
  analyzeJsonInput,
  byteLength,
  formatBytes,
  parseCsvTable,
  tableFromObjects,
  wrapObjectInArray,
  type TableData,
} from '../../utils/jsonCsvInsights'
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  Code2,
  Download,
  Sparkles,
  Table,
} from 'lucide-react'

type Mode = 'json-to-csv' | 'csv-to-json'
type Tab = 'output' | 'table'

const MODES: ReadonlyArray<{ value: Mode; label: string }> = [
  { value: 'json-to-csv', label: 'JSON to CSV' },
  { value: 'csv-to-json', label: 'CSV to JSON' },
]

const SAMPLE_JSON = `[
  {
    "id": 101,
    "name": "Sarah Connor",
    "email": "sarah@cyberdyne.io",
    "role": "Lead Architect",
    "active": true,
    "address": {
      "city": "Los Angeles",
      "country": "USA"
    }
  },
  {
    "id": 102,
    "name": "John Doe",
    "email": "john@example.com",
    "role": "Developer",
    "active": false,
    "address": {
      "city": "Berlin",
      "country": "Germany"
    }
  }
]`

const SAMPLE_CSV = `id,name,title,notes
1,"Connor, Sarah",Lead Architect,"Said ""hello"" first"
2,"Doe, John",Developer,Remote
3,"Smith, Ana",Designer,"Two words, one comma"`

const PREVIEW_LIMIT = 200
const RAW_DISPLAY_LIMIT = 100_000
const MAX_FILE_BYTES = 5 * 1024 * 1024

function downloadBlob(data: string, type: string, filename: string) {
  const url = URL.createObjectURL(new Blob([data], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

function readAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(reader.error ?? new Error('Could not read the file'))
    reader.readAsText(file)
  })
}

interface Conversion {
  output: string
  error: string
  table: TableData | null
}

const checkboxClass =
  'flex items-start gap-2 text-xs text-dim hover:text-bright cursor-pointer px-2.5 py-1.5 rounded-lg bg-muted/40 focus-within:ring-2 focus-within:ring-accent'
const ringClass = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent'

export default function JsonCsvConverter() {
  const [mode, setMode] = useState<Mode>('json-to-csv')
  const [input, setInput] = useState(SAMPLE_JSON)
  const [delimiterChoice, setDelimiterChoice] = useState(',')
  const [flatten, setFlatten] = useState(true)
  const [quoteAll, setQuoteAll] = useState(false)
  const [includeHeaders, setIncludeHeaders] = useState(true)
  const [parseNumbers, setParseNumbers] = useState(true)
  const [parseBooleans, setParseBooleans] = useState(true)
  const [activeTab, setActiveTab] = useState<Tab>('output')
  const [showAllRows, setShowAllRows] = useState(false)
  const [fileError, setFileError] = useState('')

  const isJsonMode = mode === 'json-to-csv'
  const autoDetect = !isJsonMode && delimiterChoice === 'auto'
  const delimiter = autoDetect ? detectDelimiter(input) : delimiterChoice === 'auto' ? ',' : delimiterChoice

  const jsonInfo = useMemo(() => (isJsonMode ? analyzeJsonInput(input, flatten) : null), [isJsonMode, input, flatten])
  const csvInfo = useMemo(() => (!isJsonMode ? analyzeCsvInput(input, delimiter) : null), [isJsonMode, input, delimiter])

  const { output, error, table } = useMemo<Conversion>(() => {
    if (!input.trim()) return { output: '', error: '', table: null }
    try {
      if (isJsonMode) {
        const csv = jsonToCsv(input, { delimiter, flatten, quoteAll, includeHeaders })
        return { output: csv, error: '', table: parseCsvTable(csv, delimiter, includeHeaders) }
      }
      const items = csvToJson(input, { delimiter, unflatten: flatten, parseNumbers, parseBooleans })
      return { output: JSON.stringify(items, null, 2), error: '', table: tableFromObjects(items) }
    } catch (err) {
      return { output: '', error: err instanceof Error ? err.message : 'Conversion error', table: null }
    }
  }, [input, isJsonMode, delimiter, flatten, quoteAll, includeHeaders, parseNumbers, parseBooleans])

  const changeMode = (next: Mode) => {
    if (next === mode) return
    setMode(next)
    setFileError('')
  }

  const swap = () => {
    if (output) setInput(output)
    setMode(isJsonMode ? 'csv-to-json' : 'json-to-csv')
    setFileError('')
  }

  const loadExample = (kind: Mode) => {
    setMode(kind)
    setInput(kind === 'json-to-csv' ? SAMPLE_JSON : SAMPLE_CSV)
    setDelimiterChoice(',')
    setFileError('')
  }

  const loadFile = async (file: File) => {
    setFileError('')
    try {
      const text = await readAsText(file)
      const lower = file.name.toLowerCase()
      if (lower.endsWith('.json')) {
        setMode('json-to-csv')
      } else {
        setMode('csv-to-json')
        if (lower.endsWith('.tsv')) setDelimiterChoice('\t')
      }
      setInput(text)
    } catch {
      setFileError(`Could not read ${file.name}.`)
    }
  }

  const extension = isJsonMode ? (delimiter === '\t' ? 'tsv' : 'csv') : 'json'
  const download = () => {
    if (!output) return
    downloadBlob(
      output,
      isJsonMode ? 'text/csv;charset=utf-8;' : 'application/json;charset=utf-8;',
      `data.${extension}`,
    )
  }

  const inputBytes = byteLength(input)
  const outputBytes = byteLength(output)
  const rowCount = table ? table.rows.length : 0
  const columnCount = table ? table.headers.length : 0
  const visibleRows = table ? (showAllRows ? table.rows : table.rows.slice(0, PREVIEW_LIMIT)) : []
  const rawShown = output.length > RAW_DISPLAY_LIMIT ? output.slice(0, RAW_DISPLAY_LIMIT) : output

  // Validity chip for the input and the notes that explain common mistakes.
  let chip: { tone: 'ok' | 'error' | 'warn' | 'none'; text: string } = { tone: 'none', text: 'Waiting for input' }
  const notes: string[] = []
  let canWrap = false
  if (jsonInfo) {
    switch (jsonInfo.kind) {
      case 'array':
        chip = {
          tone: 'ok',
          text: `Valid JSON array · ${jsonInfo.rows} ${jsonInfo.rows === 1 ? 'object' : 'objects'} · ${jsonInfo.columns} ${jsonInfo.columns === 1 ? 'column' : 'columns'}`,
        }
        if (jsonInfo.objects < jsonInfo.rows) {
          notes.push(`${jsonInfo.rows - jsonInfo.objects} array item(s) are not objects and become empty rows.`)
        }
        break
      case 'object':
        chip = { tone: 'warn', text: 'Valid JSON, but an object, not an array' }
        notes.push('Each array item becomes one CSV row. This single object is converted as one row.')
        canWrap = true
        break
      case 'scalar':
        chip = { tone: 'warn', text: jsonInfo.message }
        break
      case 'invalid':
        chip = {
          tone: 'error',
          text: jsonInfo.location
            ? `Invalid JSON · line ${jsonInfo.location.line}, column ${jsonInfo.location.column}`
            : 'Invalid JSON',
        }
        notes.push(jsonInfo.message)
        break
      default:
        break
    }
  } else if (csvInfo && csvInfo.kind === 'ok') {
    chip = {
      tone: csvInfo.unterminatedQuoteLine || csvInfo.raggedLines.length ? 'warn' : 'ok',
      text: `${csvInfo.rows} ${csvInfo.rows === 1 ? 'row' : 'rows'} · ${csvInfo.columns} ${csvInfo.columns === 1 ? 'column' : 'columns'} · ${autoDetect ? 'delimiter detected' : 'delimiter'}: ${delimiter === '\t' ? 'tab' : delimiter}`,
    }
    if (csvInfo.unterminatedQuoteLine) {
      notes.push(
        `A quote opened on line ${csvInfo.unterminatedQuoteLine} is never closed, so the rest of the file is read as one field. Add the closing quote.`,
      )
    }
    if (csvInfo.raggedLines.length) {
      const shown = csvInfo.raggedLines.slice(0, 5).join(', ')
      const more = csvInfo.raggedLines.length > 5 ? ` and ${csvInfo.raggedLines.length - 5} more` : ''
      notes.push(
        `${csvInfo.raggedLines.length} row(s) do not have ${csvInfo.columns} cells (line ${shown}${more}). Missing cells become empty values and extra cells are ignored.`,
      )
    }
  }

  const status = error
    ? `Conversion failed: ${error}`
    : output
      ? `Converted ${rowCount} ${rowCount === 1 ? 'row' : 'rows'} and ${columnCount} ${columnCount === 1 ? 'column' : 'columns'} to ${isJsonMode ? 'CSV' : 'JSON'}.`
      : 'Paste data, upload a file or load an example to convert it.'

  const chipIcon =
    chip.tone === 'ok' ? (
      <CheckCircle2 size={14} className="text-emerald-500 shrink-0" aria-hidden="true" />
    ) : chip.tone === 'error' ? (
      <AlertCircle size={14} className="text-rose-500 shrink-0" aria-hidden="true" />
    ) : chip.tone === 'warn' ? (
      <AlertTriangle size={14} className="text-amber-500 shrink-0" aria-hidden="true" />
    ) : null

  const flattenLabel = isJsonMode ? 'Flatten nested objects' : 'Rebuild nested objects'
  const flattenHint = isJsonMode ? 'address.city becomes its own column' : 'Dotted headers become nested objects'

  return (
    <ToolLayout
      title="JSON to CSV & CSV to JSON Converter"
      description="Convert JSON arrays to CSV spreadsheets or CSV files to JSON, with nested object flattening and a live table preview."
      tag="data"
    >
      <div className="space-y-4">
        {/* Toolbar */}
        <div className="p-3 bg-surface rounded-xl shadow-soft space-y-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <div role="group" aria-label="Direction" className="inline-flex rounded-lg bg-muted/40 p-1 gap-1">
              {MODES.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  aria-pressed={mode === m.value}
                  onClick={() => changeMode(m.value)}
                  className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${ringClass} ${
                    mode === m.value ? 'bg-accent text-accent-fg shadow-soft' : 'text-dim hover:text-bright'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <label className="flex items-center gap-2 text-xs text-dim">
              <span>Delimiter</span>
              <select
                value={isJsonMode && delimiterChoice === 'auto' ? ',' : delimiterChoice}
                onChange={(e) => setDelimiterChoice(e.target.value)}
                className={`px-2.5 py-1.5 bg-muted/40 border border-border rounded-lg text-bright text-xs font-mono ${ringClass}`}
              >
                {!isJsonMode && <option value="auto">Auto-detect</option>}
                <option value=",">Comma (,)</option>
                <option value=";">Semicolon (;)</option>
                <option value={'\t'}>Tab (\t)</option>
                <option value="|">Pipe (|)</option>
              </select>
            </label>

            <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
              <button type="button" onClick={() => loadExample('json-to-csv')} className="btn-ghost text-xs">
                <Sparkles size={13} aria-hidden="true" />
                JSON example
              </button>
              <button type="button" onClick={() => loadExample('csv-to-json')} className="btn-ghost text-xs">
                <Sparkles size={13} aria-hidden="true" />
                CSV example
              </button>
              <FileDropzone
                variant="compact"
                label="Upload file"
                accept=".csv,.tsv,.txt,.json,text/csv,application/json,text/plain"
                maxBytes={MAX_FILE_BYTES}
                tooLargeMessage="That file is larger than 5 MB. Try a smaller file."
                onFiles={(files) => void loadFile(files[0])}
                onError={setFileError}
                className="btn-ghost text-xs"
              />
              <button type="button" onClick={swap} className={`btn-ghost text-xs ${ringClass}`}>
                <ArrowLeftRight size={13} aria-hidden="true" />
                Swap direction
              </button>
            </div>
          </div>

          <div role="group" aria-label="Options" className="flex flex-wrap items-start gap-2 pt-3 border-t border-border/60">
            <label className={checkboxClass}>
              <input type="checkbox" checked={flatten} onChange={(e) => setFlatten(e.target.checked)} className="accent-accent mt-0.5" />
              <span>
                {flattenLabel}
                <span className="block text-[11px] text-dim/90">{flattenHint}</span>
              </span>
            </label>
            {isJsonMode ? (
              <>
                <label className={checkboxClass}>
                  <input type="checkbox" checked={includeHeaders} onChange={(e) => setIncludeHeaders(e.target.checked)} className="accent-accent mt-0.5" />
                  <span>
                    Include header row
                    <span className="block text-[11px] text-dim/90">First line lists the column names</span>
                  </span>
                </label>
                <label className={checkboxClass}>
                  <input type="checkbox" checked={quoteAll} onChange={(e) => setQuoteAll(e.target.checked)} className="accent-accent mt-0.5" />
                  <span>
                    Quote all fields
                    <span className="block text-[11px] text-dim/90">Wrap every value in double quotes</span>
                  </span>
                </label>
              </>
            ) : (
              <>
                <label className={checkboxClass}>
                  <input type="checkbox" checked={parseNumbers} onChange={(e) => setParseNumbers(e.target.checked)} className="accent-accent mt-0.5" />
                  <span>
                    Convert numbers
                    <span className="block text-[11px] text-dim/90">42 becomes a number, not "42"</span>
                  </span>
                </label>
                <label className={checkboxClass}>
                  <input type="checkbox" checked={parseBooleans} onChange={(e) => setParseBooleans(e.target.checked)} className="accent-accent mt-0.5" />
                  <span>
                    Convert booleans
                    <span className="block text-[11px] text-dim/90">true and false become booleans</span>
                  </span>
                </label>
              </>
            )}
          </div>
        </div>

        {fileError && (
          <div role="alert" className="flex items-center gap-2 rounded-xl bg-rose-500/10 border border-rose-500/20 px-3.5 py-2.5 text-sm text-bright">
            <AlertCircle size={16} className="text-rose-500 shrink-0" aria-hidden="true" />
            {fileError}
          </div>
        )}

        {/* Input / output */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
          <div className="rounded-xl bg-surface shadow-soft flex flex-col h-[26rem] lg:h-[30rem] overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-border/70">
              <h3 className="text-xs font-semibold text-dim">{isJsonMode ? 'JSON input' : 'CSV input'}</h3>
              <button
                type="button"
                onClick={() => setInput('')}
                disabled={!input}
                className={`btn-ghost text-xs !px-2.5 !py-1 disabled:opacity-50 disabled:cursor-not-allowed ${ringClass}`}
              >
                Clear
              </button>
            </div>
            <div className="p-3 flex-1 min-h-0 flex flex-col gap-2">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                aria-label={isJsonMode ? 'JSON input' : 'CSV input'}
                spellCheck={false}
                placeholder={isJsonMode ? 'Paste a JSON array of objects here...' : 'Paste CSV data here...'}
                className="textarea-base w-full flex-1 min-h-0 resize-none font-mono text-xs"
              />
              <div className="flex flex-wrap items-center gap-2 text-xs text-bright">
                <span
                  data-testid="validity-chip"
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 ${
                    chip.tone === 'ok'
                      ? 'bg-emerald-500/10'
                      : chip.tone === 'error'
                        ? 'bg-rose-500/10'
                        : chip.tone === 'warn'
                          ? 'bg-amber-500/10'
                          : 'bg-muted/40 text-dim'
                  }`}
                >
                  {chipIcon}
                  {chip.text}
                </span>
                {canWrap && (
                  <button
                    type="button"
                    onClick={() => setInput(wrapObjectInArray(input))}
                    className={`btn-ghost text-xs !px-2.5 !py-1 ${ringClass}`}
                  >
                    Wrap in an array
                  </button>
                )}
              </div>
              {notes.length > 0 && (
                <ul className="text-[11px] text-dim space-y-0.5 max-h-16 overflow-auto" data-testid="input-notes">
                  {notes.map((n) => (
                    <li key={n}>{n}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="rounded-xl bg-surface shadow-soft flex flex-col h-[26rem] lg:h-[30rem] overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-b border-border/70">
              <div role="tablist" aria-label="Output view" className="flex items-center gap-1">
                {(
                  [
                    { id: 'output', label: 'Raw Output', icon: Code2 },
                    { id: 'table', label: 'Table Preview', icon: Table },
                  ] as const
                ).map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    id={`jc-tab-${id}`}
                    aria-selected={activeTab === id}
                    aria-controls="jc-tabpanel"
                    onClick={() => setActiveTab(id)}
                    className={`flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-md transition-colors ${ringClass} ${
                      activeTab === id ? 'bg-accent-soft text-accent font-medium' : 'text-dim hover:text-bright'
                    }`}
                  >
                    <Icon size={13} aria-hidden="true" />
                    {label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={download}
                  disabled={!output}
                  className={`btn-ghost text-xs !px-2.5 !py-1 disabled:opacity-50 disabled:cursor-not-allowed ${ringClass}`}
                >
                  <Download size={13} aria-hidden="true" />
                  Download .{extension}
                </button>
                <CopyButton text={output} disabled={!output} />
              </div>
            </div>

            <div
              role="tabpanel"
              id="jc-tabpanel"
              aria-labelledby={`jc-tab-${activeTab}`}
              tabIndex={0}
              className={`flex-1 min-h-0 overflow-auto ${ringClass}`}
              data-testid="jc-output"
            >
              {error ? (
                <div role="alert" className="m-4 flex items-start gap-2 bg-rose-500/10 p-3 rounded-lg border border-rose-500/20 text-sm text-bright">
                  <AlertCircle size={16} className="mt-0.5 shrink-0 text-rose-500" aria-hidden="true" />
                  <span className="break-words">{error}</span>
                </div>
              ) : !output ? (
                <div className="h-full flex flex-col items-center justify-center gap-2 text-center p-4 text-dim">
                  <Sparkles size={20} className="text-accent" aria-hidden="true" />
                  <p className="text-sm">The converted {isJsonMode ? 'CSV' : 'JSON'} appears here as you type.</p>
                  <button type="button" onClick={() => loadExample(mode)} className="text-xs text-accent underline underline-offset-2">
                    Try an example
                  </button>
                </div>
              ) : activeTab === 'output' ? (
                <div className="p-4">
                  <pre className="font-mono text-xs leading-relaxed text-bright whitespace-pre-wrap break-all">{rawShown}</pre>
                  {rawShown.length < output.length && (
                    <p className="mt-2 text-xs text-dim">
                      Showing the first {RAW_DISPLAY_LIMIT.toLocaleString('en-US')} of {output.length.toLocaleString('en-US')} characters. Copy or download for the full result.
                    </p>
                  )}
                </div>
              ) : table && table.headers.length > 0 ? (
                <div>
                  <table className="w-full text-left text-xs font-mono border-collapse">
                    <thead className="sticky top-0 z-10">
                      <tr className="bg-surface shadow-[0_1px_0_0_var(--color-border,rgba(128,128,128,0.3))]">
                        <th scope="col" className="p-2 font-semibold text-dim bg-surface">#</th>
                        {table.headers.map((h, i) => (
                          <th key={i} scope="col" className="p-2 font-semibold text-accent whitespace-nowrap bg-surface">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {visibleRows.map((row, r) => (
                        <tr key={r} className="border-b border-border/40 hover:bg-muted/30">
                          <th scope="row" className="p-2 font-normal text-dim">{r + 1}</th>
                          {table.headers.map((_, c) => (
                            <td key={c} className="p-2 text-bright whitespace-nowrap">
                              {row[c] ?? ''}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {!showAllRows && table.rows.length > PREVIEW_LIMIT && (
                    <div className="p-3 flex items-center gap-3 text-xs text-dim">
                      Showing {PREVIEW_LIMIT} of {table.rows.length.toLocaleString('en-US')} rows.
                      <button type="button" onClick={() => setShowAllRows(true)} className={`btn-ghost text-xs !px-2.5 !py-1 ${ringClass}`}>
                        Show all
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="h-full flex items-center justify-center text-sm text-dim p-4">No table data available</div>
              )}
            </div>
          </div>
        </div>

        {/* Status and stats */}
        <div aria-live="polite" className="space-y-3">
          <p className="text-sm text-dim" data-testid="jc-status">{status}</p>
          {output && !error && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <StatCard label="Rows" value={rowCount.toLocaleString('en-US')} valueClassName="text-sm font-semibold" />
              <StatCard label="Columns" value={columnCount.toLocaleString('en-US')} valueClassName="text-sm font-semibold" />
              <StatCard label="Input size" value={formatBytes(inputBytes)} valueClassName="text-sm font-semibold" />
              <StatCard label="Output size" value={formatBytes(outputBytes)} valueClassName="text-sm font-semibold" />
            </div>
          )}
        </div>
      </div>
    </ToolLayout>
  )
}
