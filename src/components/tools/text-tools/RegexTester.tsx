import { useState, useMemo, useEffect, useRef } from 'react'
import { AlertTriangle, CheckCircle2, Search, Eraser, Sparkles } from 'lucide-react'
import ToolLayout from '../../ToolLayout'
import CopyButton from '../../CopyButton'
import SectionPanel from '../../ui/SectionPanel'
import StatCard from '../../ui/StatCard'
import { REGEX_EXAMPLES, type RegexExample } from '../../../utils/regexExamples'
import {
  CHEAT_SHEET,
  REGEX_FLAGS,
  buildRegex,
  buildSegments,
  lineColumn,
  matchesToText,
  summarize,
  hasNestedQuantifier,
  runRegexJob,
  MATCH_TIMEOUT_MS,
  NESTED_QUANTIFIER_WARNING,
  TIMEOUT_MESSAGE,
  type RegexJob,
  type RegexJobResult,
} from '../../../utils/regexTester'

const SAMPLE_TEXT = `The quick brown fox jumps over the lazy dog.
Contact us at hello@example.com for support.
Visit https://toolbox4devs.com for more tools.
Server IP: 192.168.1.100`

const SHOWN_MATCHES = 100

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent'

const EMPTY_RESULT: RegexJobResult = {
  matches: [],
  truncated: false,
  error: '',
  replaced: { output: '', error: '' },
  ms: 0,
}

interface RunState {
  result: RegexJobResult
  timedOut: boolean
  busy: boolean
}

/**
 * Runs matching off the main thread. A runaway pattern is stopped by terminating the
 * worker after MATCH_TIMEOUT_MS. The worker is only created inside effects (never during
 * render, so SSG/hydration is unaffected); without Worker support it falls back to inline.
 */
function useRegexRunner(job: RegexJob | null): RunState {
  const [state, setState] = useState<RunState>({ result: EMPTY_RESULT, timedOut: false, busy: false })
  const workerRef = useRef<Worker | null>(null)
  const seqRef = useRef(0)
  const killTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const slowTimers = useRef<ReturnType<typeof setTimeout>[]>([])
  const pattern = job?.pattern
  const flags = job?.flags
  const text = job?.text
  const replacement = job?.replacement

  const stopWorker = () => {
    if (killTimer.current) clearTimeout(killTimer.current)
    killTimer.current = null
    slowTimers.current.forEach(clearTimeout)
    slowTimers.current = []
    workerRef.current?.terminate()
    workerRef.current = null
  }

  useEffect(() => () => stopWorker(), [])

  useEffect(() => {
    const id = ++seqRef.current
    // Supersede any in-flight run: a stuck worker would otherwise block the next request.
    stopWorker()
    if (pattern === undefined || flags === undefined || text === undefined || replacement === undefined) {
      setState({ result: EMPTY_RESULT, timedOut: false, busy: false })
      return
    }
    const request: RegexJob = { pattern, flags, text, replacement }
    const runInline = () => setState({ result: runRegexJob(request), timedOut: false, busy: false })
    if (typeof Worker === 'undefined') {
      runInline()
      return
    }
    let worker: Worker
    try {
      worker = new Worker(new URL('./regexTester.worker.ts', import.meta.url), { type: 'module' })
    } catch {
      runInline()
      return
    }
    workerRef.current = worker
    // Only announce "Matching…" if the run is slow, so fast typing does not spam the live region.
    const slowTimer = setTimeout(() => {
      if (id === seqRef.current) setState(prev => ({ ...prev, busy: true }))
    }, 300)
    slowTimers.current.push(slowTimer)
    worker.onmessage = (e: MessageEvent<{ id: number; result: RegexJobResult }>) => {
      if (id !== seqRef.current) return
      stopWorker()
      setState({ result: e.data.result, timedOut: false, busy: false })
    }
    worker.onerror = () => {
      if (id !== seqRef.current) return
      stopWorker()
      runInline()
    }
    killTimer.current = setTimeout(() => {
      if (id !== seqRef.current) return
      stopWorker()
      setState({ result: EMPTY_RESULT, timedOut: true, busy: false })
    }, MATCH_TIMEOUT_MS)
    worker.postMessage({ id, ...request })
  }, [pattern, flags, text, replacement])

  return state
}

export default function RegexTester() {
  const [pattern, setPattern] = useState('')
  const [flags, setFlags] = useState('g')
  const [testStr, setTestStr] = useState(SAMPLE_TEXT)
  const [replacement, setReplacement] = useState('')
  const [showReplace, setShowReplace] = useState(false)

  const { regex, error: patternError } = useMemo(() => buildRegex(pattern, flags), [pattern, flags])
  const job = useMemo<RegexJob | null>(
    () => (regex && testStr ? { pattern, flags, text: testStr, replacement: showReplace ? replacement : null } : null),
    [regex, pattern, flags, testStr, showReplace, replacement]
  )
  const run = useRegexRunner(job)
  const result = run.result
  const { matches, truncated, error: matchError } = result
  const error = patternError || matchError || (run.timedOut ? TIMEOUT_MESSAGE : '')
  const nestedWarning = useMemo(() => hasNestedQuantifier(pattern), [pattern])

  const segments = useMemo(() => buildSegments(testStr, matches), [testStr, matches])
  const replaced = result.replaced

  const groupCount = matches.reduce((n, m) => Math.max(n, m.captures.length), 0)
  const namedKeys = useMemo(() => {
    const keys = new Set<string>()
    matches.forEach(m => m.groups && Object.keys(m.groups).forEach(k => keys.add(k)))
    return [...keys]
  }, [matches])

  const toggleFlag = (f: string) => setFlags(prev => (prev.includes(f) ? prev.replace(f, '') : prev + f))

  const loadExample = (ex: RegexExample) => {
    setPattern(ex.pattern)
    setFlags(ex.flags)
    setTestStr(ex.test)
  }

  const fullRegex = pattern ? `/${pattern}/${flags}` : ''
  const hasPattern = pattern.length > 0

  let status: string
  if (!hasPattern) status = 'Enter a pattern to see matches.'
  else if (error) status = `Error: ${error}`
  else if (!testStr) status = 'Add a test string to match against.'
  else if (run.busy) status = 'Matching…'
  else status = `${summarize(matches, truncated)} in ${result.ms < 1 ? '<1' : Math.round(result.ms)} ms`

  const columns = ['#', 'Match', 'Position', ...Array.from({ length: groupCount }, (_, i) => `$${i + 1}`)]

  return (
    <ToolLayout
      title="Regex Tester"
      description="Test regular expressions with live match highlighting"
      tag="text"
    >
      <div className="space-y-4">
        {/* Examples */}
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Example patterns">
          <span className="text-xs font-mono text-dim">Load Example:</span>
          {REGEX_EXAMPLES.map(ex => (
            <button
              key={ex.label}
              type="button"
              onClick={() => loadExample(ex)}
              className={`text-xs font-mono px-2.5 py-1 rounded border border-border bg-surface
                          text-dim hover:border-accent hover:text-bright transition-colors ${FOCUS}`}
            >
              {ex.label}
            </button>
          ))}
        </div>

        {/* Pattern + flags */}
        <div className="rounded-xl bg-surface shadow-soft p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="regex-pattern" className="text-xs font-semibold text-dim">
              Pattern
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => { setPattern(''); setFlags('g') }}
                disabled={!hasPattern && flags === 'g'}
                aria-label="Clear pattern"
                className={`inline-flex items-center gap-1 text-xs text-dim hover:text-bright rounded px-1.5 py-0.5
                            disabled:opacity-40 disabled:hover:text-dim ${FOCUS}`}
              >
                <Eraser size={12} aria-hidden="true" /> Clear
              </button>
              <CopyButton text={fullRegex} disabled={!fullRegex} aria-label="Copy regex literal" />
            </div>
          </div>
          <div
            className={`flex items-stretch border rounded-lg overflow-hidden bg-bg transition-colors
                        focus-within:ring-2 focus-within:ring-accent
                        ${error && hasPattern ? 'border-red-500' : 'border-border'}`}
          >
            <span className="flex items-center px-3 text-dim font-mono text-sm border-r border-border select-none" aria-hidden="true">/</span>
            <input
              id="regex-pattern"
              type="text"
              value={pattern}
              onChange={e => setPattern(e.target.value)}
              placeholder="[a-z]+"
              aria-invalid={error && hasPattern ? true : undefined}
              aria-describedby="regex-status"
              className="flex-1 min-w-0 bg-transparent px-3 py-2.5 text-sm font-mono text-bright focus:outline-none placeholder:text-dim"
              spellCheck={false}
              autoComplete="off"
              autoCapitalize="off"
            />
            <span className="flex items-center px-3 text-dim font-mono text-sm border-l border-border select-none" aria-hidden="true">/{flags}</span>
          </div>

          <div className="flex flex-wrap gap-2" role="group" aria-label="Regex flags">
            {REGEX_FLAGS.map(f => {
              const on = flags.includes(f.key)
              return (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => toggleFlag(f.key)}
                  aria-pressed={on}
                  title={f.desc}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-mono transition-colors ${FOCUS}
                              ${on ? 'bg-bright text-bg border-bright' : 'text-dim border-border hover:border-accent hover:text-bright'}`}
                >
                  <span className="font-bold">{f.key}</span>
                  <span>{f.label}</span>
                </button>
              )
            })}
          </div>
          <p className="text-xs text-dim">
            {REGEX_FLAGS.filter(f => flags.includes(f.key)).map(f => f.desc).join(' · ') || 'No flags: only the first match is found.'}
          </p>

          {nestedWarning && !error && (
            <p id="regex-warning" className="flex items-start gap-2 text-xs text-dim" data-testid="regex-nested-warning">
              <AlertTriangle size={14} className="mt-px shrink-0 text-amber-500" aria-hidden="true" />
              <span>{NESTED_QUANTIFIER_WARNING}</span>
            </p>
          )}

          {/* Live status */}
          <div
            id="regex-status"
            role="status"
            aria-live="polite"
            className={`flex items-start gap-2 rounded-lg px-3 py-2 text-xs font-mono border
                        ${error && hasPattern ? 'border-red-500 text-bright' : 'border-border text-dim'} bg-bg`}
          >
            {error && hasPattern ? (
              <AlertTriangle size={14} className="mt-px shrink-0 text-red-500" aria-hidden="true" />
            ) : matches.length > 0 ? (
              <CheckCircle2 size={14} className="mt-px shrink-0 text-accent" aria-hidden="true" />
            ) : (
              <Search size={14} className="mt-px shrink-0" aria-hidden="true" />
            )}
            <span className="min-w-0 break-words">{status}</span>
          </div>
        </div>

        {/* Input + results */}
        <div className="grid gap-4 lg:grid-cols-2 items-start">
          <SectionPanel
            title="Test String"
            extra={<span className="text-[11px] font-mono text-dim">{testStr.length} chars</span>}
            action={
              <button
                type="button"
                onClick={() => setTestStr('')}
                disabled={!testStr}
                aria-label="Clear test string"
                className={`text-xs text-dim hover:text-bright rounded px-1.5 py-0.5 disabled:opacity-40 ${FOCUS}`}
              >
                Clear
              </button>
            }
          >
            <label htmlFor="regex-test" className="sr-only">Test string</label>
            <textarea
              id="regex-test"
              value={testStr}
              onChange={e => setTestStr(e.target.value)}
              className={`w-full min-h-[14rem] bg-bg border border-border rounded-lg px-3 py-3 text-sm font-mono
                          leading-relaxed text-bright resize-y placeholder:text-dim ${FOCUS}`}
              spellCheck={false}
              placeholder="Enter test string..."
            />
            <div className="mt-3">
              <button
                type="button"
                onClick={() => setShowReplace(v => !v)}
                aria-expanded={showReplace}
                aria-controls="regex-replace-panel"
                className={`text-xs font-semibold text-dim hover:text-bright rounded px-1 py-0.5 ${FOCUS}`}
              >
                {showReplace ? 'Hide' : 'Show'} replace preview
              </button>
              {showReplace && (
                <div id="regex-replace-panel" className="mt-2 space-y-2">
                  <label htmlFor="regex-replacement" className="block text-xs text-dim">
                    Replacement (use $1, $&amp; or $&lt;name&gt;)
                  </label>
                  <input
                    id="regex-replacement"
                    type="text"
                    value={replacement}
                    onChange={e => setReplacement(e.target.value)}
                    spellCheck={false}
                    className={`w-full bg-bg border border-border rounded-lg px-3 py-2 text-sm font-mono text-bright ${FOCUS}`}
                  />
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-dim">Result</span>
                    <CopyButton text={replaced.output} disabled={!replaced.output} aria-label="Copy replaced text" />
                  </div>
                  <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-all rounded-lg border border-border bg-bg p-3 text-sm font-mono text-dim">
                    {!regex ? 'Enter a valid pattern to preview replacements.' : replaced.error || replaced.output}
                  </pre>
                </div>
              )}
            </div>
          </SectionPanel>

          <div className="space-y-4 min-w-0">
            <SectionPanel
              title="Highlighted Matches"
              dot={matches.length > 0 ? 'bg-green-500' : undefined}
              copyText={matchesToText(matches)}
            >
              {hasPattern && !error && testStr ? (
                <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-all font-mono text-sm leading-relaxed" data-testid="regex-highlight">
                  {segments.map((s, i) =>
                    s.match >= 0 ? (
                      <mark key={i} className="bg-bright text-bg rounded-sm px-0.5 not-italic font-medium">{s.text}</mark>
                    ) : (
                      <span key={i} className="text-dim">{s.text}</span>
                    )
                  )}
                </pre>
              ) : (
                <div className="flex flex-col items-center gap-2 py-6 text-center">
                  <Sparkles size={20} className="text-accent" aria-hidden="true" />
                  <p className="text-sm text-dim max-w-xs">
                    {run.timedOut
                      ? 'Matching was stopped. Simplify the pattern or shorten the test string.'
                      : error && hasPattern
                      ? 'Fix the pattern above to see matches here.'
                      : !hasPattern
                        ? 'Type a pattern, or start from a ready-made one.'
                        : 'Add some text to test against.'}
                  </p>
                  {!hasPattern && (
                    <button
                      type="button"
                      onClick={() => loadExample(REGEX_EXAMPLES[0])}
                      className={`text-xs font-semibold px-3 py-1.5 rounded-lg bg-bright text-bg ${FOCUS}`}
                    >
                      Try the email example
                    </button>
                  )}
                </div>
              )}
            </SectionPanel>

            {matches.length > 0 && !error && (
              <>
                <div className="grid grid-cols-3 gap-2 text-xs font-mono">
                  <StatCard label="Matches" value={`${matches.length}${truncated ? '+' : ''}`} valueClassName="text-lg font-semibold" />
                  <StatCard label="Groups" value={groupCount + namedKeys.length === 0 ? 'None' : String(groupCount)} valueClassName="text-lg font-semibold" subValue={namedKeys.length ? `${namedKeys.length} named` : undefined} />
                  <StatCard label="Time" value={`${result.ms < 1 ? '<1' : Math.round(result.ms)} ms`} valueClassName="text-lg font-semibold" />
                </div>

                <SectionPanel title={`Match Details (${matches.length}${truncated ? '+' : ''})`}>
                  <div className="max-h-72 overflow-auto -mx-4 px-4">
                    <table className="w-full text-xs font-mono">
                      <caption className="sr-only">Matches with position and capture groups</caption>
                      <thead>
                        <tr className="border-b border-border text-left text-dim">
                          {columns.map(c => (
                            <th key={c} scope="col" className="py-1.5 pr-3 font-semibold whitespace-nowrap">{c}</th>
                          ))}
                          {namedKeys.map(k => (
                            <th key={`n-${k}`} scope="col" className="py-1.5 pr-3 font-semibold whitespace-nowrap">{k}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {matches.slice(0, SHOWN_MATCHES).map((m, i) => {
                          const pos = lineColumn(testStr, m.index)
                          return (
                            <tr key={i} className="border-b border-border/60 last:border-0 align-top">
                              <td className="py-1.5 pr-3 text-dim">{i + 1}</td>
                              <td className="py-1.5 pr-3 text-bright break-all">
                                {m.value === '' ? <em className="text-dim not-italic">(empty)</em> : <span className="bg-accent/10 rounded px-1">{m.value}</span>}
                              </td>
                              <td className="py-1.5 pr-3 text-dim whitespace-nowrap" title={`Index ${m.index}–${m.end}, length ${m.value.length}`}>
                                {m.index}–{m.end} · L{pos.line}:{pos.column}
                              </td>
                              {Array.from({ length: groupCount }, (_, g) => (
                                <td key={g} className="py-1.5 pr-3 text-dim break-all">
                                  {m.captures[g] === undefined ? '—' : m.captures[g]}
                                </td>
                              ))}
                              {namedKeys.map(k => (
                                <td key={k} className="py-1.5 pr-3 text-dim break-all">
                                  {m.groups?.[k] === undefined ? '—' : m.groups[k]}
                                </td>
                              ))}
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                  {matches.length > SHOWN_MATCHES && (
                    <p className="pt-2 text-center text-xs font-mono text-dim">
                      Showing first {SHOWN_MATCHES} of {matches.length}{truncated ? '+' : ''} matches
                    </p>
                  )}
                </SectionPanel>
              </>
            )}
          </div>
        </div>

        {/* Cheat sheet */}
        <details className="rounded-xl bg-surface shadow-soft group">
          <summary className={`cursor-pointer select-none px-4 py-3 text-xs font-semibold text-dim hover:text-bright rounded-xl ${FOCUS}`}>
            Regex cheat sheet
          </summary>
          <dl className="grid gap-x-6 gap-y-1.5 px-4 pb-4 sm:grid-cols-2 lg:grid-cols-3">
            {CHEAT_SHEET.map(row => (
              <div key={row.token} className="flex items-baseline gap-2 min-w-0">
                <dt className="shrink-0 rounded bg-bg border border-border px-1.5 py-0.5 font-mono text-xs text-bright">{row.token}</dt>
                <dd className="text-xs text-dim">{row.desc}</dd>
              </div>
            ))}
          </dl>
        </details>
      </div>
    </ToolLayout>
  )
}
