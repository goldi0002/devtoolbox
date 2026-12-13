import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import ToolbarSlot from '../../shell/ToolbarSlot'
import ShareButton from '../../ui/ShareTool'
import { useNavigate } from 'react-router-dom'
import { serializePipelineToHash } from '../../../utils/pipelineEngine'
import CodeInput from '../../CodeInput'
import CodeBlock from '../../CodeBlock'
import ErrorBanner from '../../ui/ErrorBanner'
import JsonTreeView from './JsonTreeView'
import JsonTableView from './JsonTableView'
import JsonStatsPanel from './JsonStatsPanel'
import { navTools as tools } from '../../../tools/navIndex'
import { useHashData } from '../../../hooks/useHashData'
import { JsonDataShare } from '../../../types/share'
import { getErrorMessage } from '../../../utils/errors'
import {
  FormatOptions,
  JsonStats,
  JsonErrorDetail,
  IndentOption,
  SortKeyMode,
  CaseMode,
  analyzeJsonError,
  autoRepairJson,
  computeJsonStats,
  formatJsonData,
  queryJsonData,
  jsonToTypeScript,
  generateSampleJson,
  escapeJsonString,
  unescapeJsonString,
  indentToSelectValue,
  indentFromSelectValue
} from '../../../utils/jsonEngine'
import { inspectJson, stripBom, summarizeWarnings } from '../../../utils/jsonInspect'
import {
  Sparkles,
  Braces,
  Minimize2,
  Wrench,
  ArrowDownAZ,
  Filter,
  Layers,
  Table,
  BarChart3,
  Code2,
  FileDown,
  FileCode,
  Copy,
  Check,
  Zap,
  RotateCcw,
  SlidersHorizontal,
  ChevronDown,
  Sparkle,
  Split,
  Eye
} from 'lucide-react'
import YAML from 'yaml'

const INITIAL_SAMPLE = generateSampleJson('ecommerce')

type ViewMode = 'split' | 'code' | 'tree' | 'table' | 'stats'
type QueryEngine = 'path' | 'jsexpr' | 'search'
type SampleType = 'ecommerce' | 'github' | 'broken' | 'large_benchmark' | 'weather'

export default function JsonFormatter() {
  const [input, setInput] = useState(INITIAL_SAMPLE)
  const [output, setOutput] = useState('')
  const [errorDetail, setErrorDetail] = useState<JsonErrorDetail | null>(null)
  const [warnings, setWarnings] = useState<string[]>([])
  const [parsedJson, setParsedJson] = useState<any>(null)
  const [stats, setStats] = useState<JsonStats | null>(null)
  const [isValid, setIsValid] = useState(true)
  const [isProcessing, setIsProcessing] = useState(false)
  const [execTime, setExecTime] = useState<number>(0)

  // Layout and Display Views
  const [viewMode, setViewMode] = useState<ViewMode>('split')

  // Formatting & Transformation Options
  const [indent, setIndent] = useState<IndentOption>(2)
  const [sortKeys, setSortKeys] = useState<SortKeyMode>('none')
  const [caseMode, setCaseMode] = useState<CaseMode>('none')
  const [removeNulls, setRemoveNulls] = useState(false)
  const [removeEmptyStrings, setRemoveEmptyStrings] = useState(false)
  const [escapeUnicode, setEscapeUnicode] = useState(false)
  const [showAdvancedOptions, setShowAdvancedOptions] = useState(false)

  // Query & Filter Bar
  const [filterQuery, setFilterQuery] = useState('')
  const [queryEngine, setQueryEngine] = useState<QueryEngine>('path')
  const [queryError, setQueryError] = useState<string | null>(null)
  const [queryMatchCount, setQueryMatchCount] = useState<number | null>(null)

  // Export / Convert states
  const [copiedAction, setCopiedAction] = useState<string | null>(null)

  const meta = tools.find(t => t.slug === 'json-formatter')
  const processingRef = useRef(0)

  useHashData<JsonDataShare>((value) => {
    if (value.input && typeof value.input === 'string') {
      setInput(value.input)
      if (value.meta?.mode === 'minify') setIndent('minified')
    }
  })

  // Format options payload
  const formatOptions: FormatOptions = useMemo(() => ({
    indent,
    sortKeys,
    caseMode,
    removeNulls,
    removeEmptyStrings,
    escapeUnicode
  }), [indent, sortKeys, caseMode, removeNulls, removeEmptyStrings, escapeUnicode])

  // Core Non-Blocking Processing Loop
  const handleProcess = useCallback(async (
    currentInput = input,
    opts = formatOptions,
    query = filterQuery,
    engine = queryEngine
  ) => {
    const runId = ++processingRef.current
    const { text: source, hadBom } = stripBom(currentInput)
    const trimmed = source.trim()

    if (!trimmed) {
      setWarnings([])
      setOutput('')
      setParsedJson(null)
      setStats(null)
      setErrorDetail(null)
      setIsValid(true)
      setQueryError(null)
      setQueryMatchCount(null)
      return
    }

    setIsProcessing(true)

    try {
      // 1. Initial validation test
      let parsed: any
      try {
        parsed = JSON.parse(source)
      } catch {
        // Detailed error analysis. Clear the previous result so a stale output
        // cannot be copied or downloaded while the input is invalid.
        const err = analyzeJsonError(source)
        setErrorDetail(err)
        setIsValid(false)
        setParsedJson(null)
        setStats(null)
        setOutput('')
        setWarnings([])
        setIsProcessing(false)
        return
      }

      setIsValid(true)
      setErrorDetail(null)
      const notes = summarizeWarnings(inspectJson(source))
      if (hadBom) notes.unshift('A byte order mark (BOM) at the start of the input was ignored. The output does not include it.')
      setWarnings(notes)

      // 2. Query/Filter step if query is provided
      let dataToFormat = parsed
      if (query.trim()) {
        const qRes = queryJsonData(parsed, query, engine)
        if (qRes.error) {
          setQueryError(qRes.error)
          setQueryMatchCount(0)
        } else {
          setQueryError(null)
          setQueryMatchCount(qRes.matchCount)
          dataToFormat = qRes.data
        }
      } else {
        setQueryError(null)
        setQueryMatchCount(null)
      }

      setParsedJson(dataToFormat)

      // 3. Process formatting in Web Worker or synchronous fallback
      const start = performance.now()
      const formatted = formatJsonData(dataToFormat, opts)
      const computedStats = computeJsonStats(dataToFormat, source)
      const duration = Math.max(0.1, Number((performance.now() - start).toFixed(1)))

      if (processingRef.current === runId) {
        setOutput(formatted)
        setStats(computedStats)
        setExecTime(duration)
        setIsProcessing(false)
      }
    } catch (err: any) {
      if (processingRef.current === runId) {
        setIsValid(false)
        setErrorDetail({
          message: getErrorMessage(err, 'Failed to format JSON'),
          line: 1,
          column: 1,
          offset: 0,
          snippet: ''
        })
        setIsProcessing(false)
      }
    }
  }, [input, formatOptions, filterQuery, queryEngine])

  // Debounced auto-run on change
  useEffect(() => {
    const timer = setTimeout(() => {
      handleProcess(input, formatOptions, filterQuery, queryEngine)
    }, 80)
    return () => clearTimeout(timer)
  }, [input, formatOptions, filterQuery, queryEngine, handleProcess])

  // Auto Repair JSON
  const handleAutoRepair = () => {
    const repaired = autoRepairJson(input)
    setInput(repaired)
    handleProcess(repaired, formatOptions, filterQuery, queryEngine)
  }

  // Load Preset Samples
  // The sample picker shows the loaded sample until the input is edited.
  const [loadedSample, setLoadedSample] = useState<{ id: SampleType; text: string } | null>(null)
  const handleLoadSample = (sampleType: SampleType) => {
    const sample = generateSampleJson(sampleType)
    setLoadedSample({ id: sampleType, text: sample })
    setInput(sample)
    setFilterQuery('')
    setQueryError(null)
  }

  // Quick Action: Escape / Unescape String
  const handleEscapeToggle = () => {
    try {
      if (input.trim().startsWith('"') && input.trim().endsWith('"')) {
        const unescaped = unescapeJsonString(input)
        setInput(unescaped)
      } else {
        const escaped = escapeJsonString(output || input)
        setInput(escaped)
      }
    } catch (e) {
      console.error(e)
    }
  }

  // Quick Action: Download JSON file
  const handleDownloadJson = () => {
    if (!output) return
    const blob = new Blob([output], { type: 'application/json;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', `formatted_${Date.now()}.json`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  // Export to TypeScript Definitions
  const handleCopyTypeScript = () => {
    if (!parsedJson) return
    try {
      const tsCode = jsonToTypeScript(parsedJson, 'RootData')
      navigator.clipboard.writeText(tsCode)
      setCopiedAction('typescript')
      setTimeout(() => setCopiedAction(null), 2000)
    } catch (e) {
      console.error(e)
    }
  }

  // Export to YAML
  const handleCopyYaml = () => {
    if (!parsedJson) return
    try {
      const yamlStr = YAML.stringify(parsedJson)
      navigator.clipboard.writeText(yamlStr)
      setCopiedAction('yaml')
      setTimeout(() => setCopiedAction(null), 2000)
    } catch (e) {
      console.error(e)
    }
  }

  const getShareData = (): JsonDataShare => ({
    input,
    output,
    tool: {
      name: meta?.name || 'JSON Formatter',
      description: meta?.description || 'Format, validate, query, or minify JSON data on the client.',
      category: meta?.category || 'json-tools',
      slug: meta?.slug || 'json-formatter',
      url: typeof window !== 'undefined' ? window.location.origin + window.location.pathname : '',
    },
    meta: {
      mode: indent === 'minified' ? 'minify' : 'format',
      createdAt: Date.now(),
    },
  })

  const navigate = useNavigate()
  const sendToPipeline = () => {
    const hash = serializePipelineToHash({
      input: output || input,
      steps: [{ id: 'step-1', operationId: 'json-prettify', enabled: true, options: { indent: 2, sortKeys: false } }],
    })
    navigate(`/pipeline-studio#recipe=${hash}`)
  }
  const handleCopyOutput = async () => {
    if (!output) return
    try {
      await navigator.clipboard.writeText(output)
      setCopiedAction('output')
      setTimeout(() => setCopiedAction(null), 1800)
    } catch {
      /* clipboard unavailable */
    }
  }
  const [showQuery, setShowQuery] = useState(false)
  const formatBytes = (n: number) => (n < 1024 ? `${n} B` : `${(n / 1024).toFixed(1)} KB`)
  const views: Array<{ id: ViewMode; label: string }> = [
    { id: 'split', label: 'Split' },
    { id: 'tree', label: 'Tree' },
    { id: 'table', label: 'Table' },
    { id: 'stats', label: 'Schema' },
  ]
  const segBtn = (on: boolean) =>
    `rounded-lg px-3 py-1 text-[13px] font-medium transition-colors ${on ? 'bg-surface text-bright shadow-soft' : 'text-dim hover:text-bright'}`
  const outBtn = 'rounded-lg bg-surface px-3 py-1.5 text-[13px] font-medium text-bright shadow-soft transition-colors hover:bg-border/40 disabled:opacity-40'
  const docRows: Array<[string, string]> = [
    ['Size', stats ? formatBytes(stats.rawSizeBytes) : '—'],
    ['Lines', stats ? String(stats.lineCount) : '—'],
    ['Depth', stats ? String(stats.depth) : '—'],
    ['Keys', stats ? String(stats.totalKeys) : '—'],
  ]
  const setIndentAndRun = (v: IndentOption) => {
    setIndent(v)
    handleProcess(input, { ...formatOptions, indent: v })
  }

  // View tabs and the Query toggle. They go in the app toolbar from the sm breakpoint up,
  // where #toolbar-center is shown, and in a scrollable row above the tool on phones.
  const viewControls = (
    <div className="flex shrink-0 items-center gap-2">
      <div className="flex gap-0.5 rounded-[10px] bg-border/50 p-0.5" role="tablist" aria-label="View mode">
        {views.map(v => (
          <button key={v.id} role="tab" aria-selected={viewMode === v.id} onClick={() => setViewMode(v.id)} className={segBtn(viewMode === v.id)}>
            {v.label}
          </button>
        ))}
      </div>
      {/* Query toggles the filter bar and works with any view, so it is not one of the view tabs. */}
      <button
        type="button"
        aria-pressed={showQuery}
        aria-label={showQuery ? 'Hide query bar' : 'Show query bar'}
        onClick={() => setShowQuery(q => !q)}
        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-[13px] font-medium transition-colors ${
          showQuery ? 'bg-accent text-accent-fg' : 'bg-border/50 text-dim hover:text-bright'
        }`}
      >
        <Filter size={13} aria-hidden="true" />
        Query
        {filterQuery && !showQuery && <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />}
      </button>
    </div>
  )

  return (
    <div className="space-y-3">
      <ToolbarSlot id="toolbar-center">{viewControls}</ToolbarSlot>
      <div className="no-scrollbar -mx-1 overflow-x-auto px-1 sm:hidden">{viewControls}</div>
      <ToolbarSlot id="toolbar-actions">
        <ShareButton data={getShareData()} size="sm" disabled={!output} />
      </ToolbarSlot>

      {/* ── Options row ────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex gap-0.5 rounded-[10px] bg-border/50 p-0.5">
          <button onClick={() => setIndentAndRun(2)} aria-pressed={indent === 2} className={segBtn(indent === 2)}>2 spaces</button>
          <button onClick={() => setIndentAndRun(4)} aria-pressed={indent === 4} className={segBtn(indent === 4)}>4 spaces</button>
          <button onClick={() => setIndentAndRun('minified')} aria-pressed={indent === 'minified'} className={segBtn(indent === 'minified')}>Minify</button>
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-[13px] text-bright">
          <button
            type="button"
            role="switch"
            aria-checked={sortKeys !== 'none'}
            aria-label="Sort keys"
            onClick={() => setSortKeys(sortKeys === 'none' ? 'asc' : 'none')}
            className={`relative h-[22px] w-[38px] rounded-full transition-colors ${sortKeys !== 'none' ? 'bg-emerald-500' : 'bg-muted'}`}
          >
            <span className={`absolute top-0.5 h-[18px] w-[18px] rounded-full bg-white shadow transition-all ${sortKeys !== 'none' ? 'left-[18px]' : 'left-0.5'}`} />
          </button>
          Sort keys
        </label>

        <button onClick={handleAutoRepair} className="flex items-center gap-1.5 text-[13px] text-bright hover:text-accent" title="Auto-repair unquoted keys, single quotes, trailing commas, comments and Python literals">
          <Wrench size={13} /> Repair
        </button>

        <button onClick={() => setShowAdvancedOptions(!showAdvancedOptions)} className={`text-[13px] ${showAdvancedOptions ? 'text-accent' : 'text-dim hover:text-bright'}`}>
          Transforms
        </button>

        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${isValid ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-400' : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'}`}
        >
          {isProcessing ? 'Working…' : isValid ? `✓ Valid${execTime > 0 ? ` · ${execTime} ms` : ''}` : 'Invalid JSON'}
        </span>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <button onClick={handleCopyTypeScript} disabled={!isValid || !parsedJson} className={outBtn}>
            {copiedAction === 'typescript' ? 'Copied' : 'Copy as TypeScript'}
          </button>
          <button onClick={handleCopyYaml} disabled={!isValid || !parsedJson} className={outBtn}>
            {copiedAction === 'yaml' ? 'Copied' : 'Copy YAML'}
          </button>
          <button onClick={handleCopyOutput} disabled={!output} className="btn-primary !py-1.5 !text-[13px] disabled:opacity-40">
            {copiedAction === 'output' ? 'Copied' : 'Copy output'}
          </button>
        </div>
      </div>

      {(showAdvancedOptions || showQuery) && (
        <div className="space-y-2.5 rounded-xl bg-surface p-3 shadow-soft">
          <div className="flex items-center gap-2 text-xs text-dim">
            <span>Samples:</span>
            <select
            aria-label="Load sample JSON"
            onChange={(e) => {
              if (e.target.value) handleLoadSample(e.target.value as SampleType)
            }}
            value={loadedSample && loadedSample.text === input ? loadedSample.id : ''}
            className="rounded-lg bg-border/50 px-2.5 py-1 text-[13px] text-bright focus:outline-none focus:ring-2 focus:ring-accent"
          >
            <option value="" disabled>Load sample…</option>
            <option value="ecommerce">E-Commerce API Payload</option>
            <option value="github">GitHub Repository API</option>
            <option value="large_benchmark">1,000 Records Benchmark</option>
            <option value="broken">Broken JSON (Test Auto-Repair)</option>
            <option value="weather">Weather Forecast GeoJSON</option>
          </select>
          </div>
          {/* Advanced Transformations Collapsible Bar */}
          {showAdvancedOptions && (
            <div className="pt-2.5 border-t border-border/70 flex flex-wrap items-center gap-4 text-xs  text-dim animate-in fade-in duration-150">
              {/* Case Conversion */}
              <div className="flex items-center gap-1.5">
                <span>Key Case:</span>
                <select
                  aria-label="Key Case"
                  value={caseMode}
                  onChange={(e) => setCaseMode(e.target.value as CaseMode)}
                  className="bg-border/50 rounded-md px-2 py-1 text-bright text-xs focus:outline-none focus:ring-2 focus:ring-accent"
                >
                  <option value="none">Original</option>
                  <option value="camel">camelCase</option>
                  <option value="snake">snake_case</option>
                  <option value="kebab">kebab-case</option>
                  <option value="pascal">PascalCase</option>
                  <option value="constant">CONSTANT_CASE</option>
                </select>
              </div>

              {/* Indent Tab option */}
              <div className="flex items-center gap-1.5">
                <span>Indent:</span>
                <select
                  aria-label="Indentation"
                  value={indentToSelectValue(indent)}
                  onChange={(e) => setIndent(indentFromSelectValue(e.target.value))}
                  className="bg-border/50 rounded-md px-2 py-1 text-bright text-xs focus:outline-none focus:ring-2 focus:ring-accent"
                >
                  <option value="2">2 Spaces</option>
                  <option value="3">3 Spaces</option>
                  <option value="4">4 Spaces</option>
                  <option value="tab">Tab</option>
                  <option value="minified">Minified (Compact)</option>
                </select>
              </div>

              {/* Cleaning Checkboxes */}
              <label className="flex items-center gap-1.5 cursor-pointer hover:text-bright">
                <input
                  type="checkbox"
                  checked={removeNulls}
                  onChange={(e) => setRemoveNulls(e.target.checked)}
                  className="rounded border-border text-accent focus:ring-0"
                />
                <span>Remove Nulls</span>
              </label>

              <label className="flex items-center gap-1.5 cursor-pointer hover:text-bright">
                <input
                  type="checkbox"
                  checked={removeEmptyStrings}
                  onChange={(e) => setRemoveEmptyStrings(e.target.checked)}
                  className="rounded border-border text-accent focus:ring-0"
                />
                <span>Remove Empty Strings</span>
              </label>

              {/* Quick Escape / Unescape */}
              <button
                onClick={handleEscapeToggle}
                className="px-2 py-1 rounded bg-border/50 hover:bg-border text-bright transition-colors text-xs"
                title="Escape quotes and newlines for embedding in strings or unescape JSON string"
              >
                Escape / Unescape String
              </button>
            </div>
          )}
          {showQuery && (
            <div className="pt-0">
          {/* ── Filter & Query Bar ─────────────────────────────────── */}
          <div className="pt-2.5 border-t border-border/70 flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 text-xs  text-dim">
              <Filter size={13} className="text-accent" />
              <span>Query:</span>
            </div>

            {/* Query Engine Type Selector */}
            <select
              aria-label="Query engine"
              value={queryEngine}
              onChange={(e) => setQueryEngine(e.target.value as QueryEngine)}
              className="bg-border/50 rounded-md px-2 py-1 text-bright text-xs  focus:outline-none"
            >
              <option value="path">JSONPath / Dot Path (e.g. $.data.products[*].name)</option>
              <option value="jsexpr">JavaScript Expression (e.g. x =&gt; x.price &gt; 100)</option>
              <option value="search">Full-Text / Regex Match (e.g. /processor/i)</option>
            </select>

            {/* Query Input */}
            <div className="flex-1 min-w-[200px] relative">
              <input
                type="text"
                value={filterQuery}
                onChange={(e) => setFilterQuery(e.target.value)}
                placeholder={
                  queryEngine === 'path'
                    ? 'Enter path expression (e.g. data.products[0], items.*.id)...'
                    : queryEngine === 'jsexpr'
                    ? 'Enter filter expression (e.g. x => x.score > 4)...'
                    : 'Search keys and values across entire JSON tree...'
                }
                className="w-full px-3 py-1 bg-border/50 rounded-md text-xs  text-bright placeholder-dim/50 focus:outline-none focus:ring-2 focus:ring-accent"
              />
              {filterQuery && (
                <button
                  onClick={() => setFilterQuery('')}
                  aria-label="Clear filter"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-dim hover:text-bright text-xs"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Query Result Count or Error Badge */}
            {queryMatchCount !== null && !queryError && filterQuery && (
              <span className="px-2 py-0.5 rounded bg-accent-soft text-accent text-[11px] ">
                {queryMatchCount} {queryMatchCount === 1 ? 'match' : 'matches'}
              </span>
            )}
            {queryError && (
              <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30 text-[11px]  truncate max-w-xs">
                Query error: {queryError}
              </span>
            )}
          </div>
            </div>
          )}
        </div>
      )}

        {/* ── Error Banner With Precise Location & Repair ────────── */}
        {!isValid && errorDetail && (
          <div className="p-4 bg-rose-500/10 border border-rose-500/30 rounded-xl  text-xs text-rose-200 shadow-sm space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-semibold text-rose-400">
                <span>Syntax Error at Line {errorDetail.line}, Column {errorDetail.column}</span>
              </div>
              <button
                onClick={handleAutoRepair}
                className="px-3 py-1 bg-rose-600 hover:bg-rose-500 text-white font-medium rounded-md flex items-center gap-1.5 transition-colors shadow-xs"
              >
                <Wrench size={13} />
                <span>Fix with Auto-Repair</span>
              </button>
            </div>

            <p className="text-dim">{errorDetail.message}</p>

            {errorDetail.snippet && (
              <pre className="p-2.5 bg-black/40 rounded border border-rose-500/20 text-rose-300 overflow-x-auto whitespace-pre">
                {errorDetail.snippet}
              </pre>
            )}

            {errorDetail.suggestion && (
              <div className="text-[11px] text-amber-300/90 flex items-start gap-1.5 bg-amber-500/10 p-2 rounded border border-amber-500/20">
                <Sparkle size={13} className="shrink-0 mt-0.5 text-amber-400" />
                <span><strong>Suggestion:</strong> {errorDetail.suggestion}</span>
              </div>
            )}
          </div>
        )}

        {isValid && warnings.length > 0 && (
          <div role="status" data-testid="json-warnings" className="space-y-1 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
            {warnings.map(w => (
              <p key={w}><strong>Warning:</strong> {w}</p>
            ))}
          </div>
        )}

      {/* ── Workspace ──────────────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_250px]">
        <div className="min-w-0">
        {viewMode === 'split' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
            {/* Input Editor */}
            <div className="space-y-2">
              <CodeInput
                value={input}
                onChange={setInput}
                language="json"
                label="input.json"
                placeholder="Paste or drop JSON here..."
                minHeight="calc(100vh - 235px)"
                maxHeight="calc(100vh - 235px)"
                sampleValue={INITIAL_SAMPLE}
                sampleLabel="Sample"
              />
            </div>

            {/* Output Formatted View */}
            <div className="space-y-2">
              <CodeBlock
                code={output}
                language="json"
                label={
                  filterQuery
                    ? `filtered.json (${queryMatchCount ?? 0} matches)`
                    : indent === 'minified'
                    ? 'output.min.json'
                    : 'output.json'
                }
                status={isProcessing ? 'loading' : isValid ? 'ready' : 'error'}
                minHeight="calc(100vh - 235px)"
                maxHeight="calc(100vh - 235px)"
                badge={isValid ? 'Formatted' : 'Error'}
              />
            </div>
          </div>
        )}

        {viewMode === 'tree' && (
          <div className="space-y-4">
            {isValid && parsedJson ? (
              <JsonTreeView data={parsedJson} maxInitialDepth={2} />
            ) : (
              <div className="p-8 text-center bg-surface rounded-xl border border-border text-subtle font-mono text-xs">
                <p>Enter valid JSON in the editor to inspect the interactive tree hierarchy.</p>
              </div>
            )}
          </div>
        )}

        {viewMode === 'table' && (
          <div className="space-y-4">
            {isValid && parsedJson ? (
              <JsonTableView data={parsedJson} />
            ) : (
              <div className="p-8 text-center bg-surface rounded-xl border border-border text-subtle font-mono text-xs">
                <p>Enter valid JSON in the editor to inspect tabular data.</p>
              </div>
            )}
          </div>
        )}

        {viewMode === 'stats' && (
          <div className="space-y-4">
            {stats ? (
              <JsonStatsPanel stats={stats} />
            ) : (
              <div className="p-8 text-center bg-surface rounded-xl border border-border text-subtle font-mono text-xs">
                <p>Provide valid JSON to view structure metrics and memory footprint analytics.</p>
              </div>
            )}
          </div>
        )}
        </div>

        <aside className="space-y-5" aria-label="Inspector">
          <div>
            <h2 className="mb-1.5 px-1 text-xs font-semibold text-subtle">Document</h2>
            <div className="divide-y divide-border/70 rounded-xl bg-surface shadow-soft">
              {docRows.map(([k, v]) => (
                <div key={k} className="flex items-center justify-between px-3.5 py-2 text-[13px]">
                  <span className="text-dim">{k}</span>
                  <b className="font-semibold text-bright tabular-nums">{v}</b>
                </div>
              ))}
            </div>
          </div>
          <div>
            <h2 className="mb-1.5 px-1 text-xs font-semibold text-subtle">Send to</h2>
            <div className="divide-y divide-border/70 overflow-hidden rounded-xl bg-surface shadow-soft">
              {[
                ['JSON → TypeScript', handleCopyTypeScript],
                ['JSON → YAML', handleCopyYaml],
                ['JSON Schema', () => setViewMode('stats')],
                ['Download .json', handleDownloadJson],
                ['Add to pipeline', sendToPipeline],
              ].map(([label, fn]) => (
                <button key={label as string} onClick={fn as () => void} disabled={!isValid} className="flex w-full items-center justify-between px-3.5 py-2 text-left text-[13px] text-bright transition-colors hover:bg-border/40 disabled:opacity-40">
                  {label as string}
                  <span className="text-subtle">›</span>
                </button>
              ))}
            </div>
          </div>
        </aside>
      </div>

      <div className="-mx-4 flex items-center justify-between border-t border-border/70 bg-bg px-4 py-1.5 text-xs text-dim sm:-mx-5 sm:px-5 lg:sticky lg:bottom-0 lg:z-20">
        <span className="flex items-center gap-3"><span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />Runs locally in your browser</span><span>UTF-8</span></span>
        <span>Formats as you type</span>
      </div>
    </div>
  )
}
