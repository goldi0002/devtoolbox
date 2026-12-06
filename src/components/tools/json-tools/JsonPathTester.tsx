import { useMemo, useRef, useState } from 'react'
import ToolLayout from '../../ToolLayout'
import CopyButton from '../../CopyButton'
import TextAreaField from '../../ui/TextAreaField'
import {
  CHEAT_SHEET_DOCUMENT,
  JSONPATH_CHEAT_SHEET,
  MAX_RESULTS,
  checkJsonInput,
  jsonPathErrorPosition,
  queryJsonPath,
  type JsonPathResult,
} from '../../../utils/jsonPath'

const PRESETS: { label: string; expression: string }[] = [
  { label: 'Cheap books', expression: '$.store.book[?(@.price < 10)].title' },
  { label: 'All prices', expression: '$..price' },
  { label: 'Last book', expression: '$.store.book[-1]' },
  { label: 'First two', expression: '$.store.book[0:2].author' },
  { label: 'Has ISBN', expression: '$.store.book[?(@.isbn)].title' },
  { label: 'Fiction under 10', expression: "$.store.book[?(@.category == 'fiction' && @.price < 10)].title" },
]

type View = 'matches' | 'json'

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent'
const CARD = 'rounded-xl bg-surface shadow-soft'
const LABEL = 'text-[11px] font-semibold uppercase tracking-wider text-dim'
const COPY = '!text-dim'

function Copy({ text, what, label }: { text: string; what: string; label?: string }) {
  return <CopyButton text={text} label={label} aria-label={`Copy ${what}`} className={COPY} />
}

function formatValue(value: unknown): string {
  return JSON.stringify(value, null, 2)
}

/** Shows the expression with the character the parser stopped at underlined. */
function ExpressionPointer({ expression, position }: { expression: string; position: number }) {
  const at = Math.min(position, expression.length)
  const before = expression.slice(0, at)
  const current = expression.slice(at, at + 1)
  const after = expression.slice(at + 1)
  return (
    <code className="mt-1 block overflow-x-auto whitespace-pre font-mono text-xs text-dim" data-testid="jsonpath-pointer">
      {before}
      <span className="rounded-sm bg-bg px-px font-bold text-bright underline decoration-wavy">{current || '␣'}</span>
      {after}
    </code>
  )
}

export default function JsonPathTester() {
  const [json, setJson] = useState(CHEAT_SHEET_DOCUMENT)
  const [expression, setExpression] = useState(PRESETS[0].expression)
  const [view, setView] = useState<View>('matches')
  const jsonFieldRef = useRef<HTMLDivElement>(null)

  const check = useMemo(() => (json.trim() ? checkJsonInput(json) : null), [json])
  const result = useMemo<JsonPathResult | null>(
    () => (check && check.ok ? queryJsonPath(check.value, expression) : null),
    [check, expression],
  )

  const jumpToJsonError = () => {
    if (!check || check.ok || check.offset === undefined) return
    const area = jsonFieldRef.current?.querySelector('textarea')
    if (!area) return
    area.focus()
    const end = Math.min(check.offset + 1, json.length)
    area.setSelectionRange(check.offset, end)
    // Scroll the caret line into view: textareas do not do it for programmatic selection.
    const line = (check.line ?? 1) - 1
    const lineHeight = parseFloat(getComputedStyle(area).lineHeight) || 18
    area.scrollTop = Math.max(0, line * lineHeight - area.clientHeight / 2)
  }

  const matches = result && result.ok ? result.matches : []
  const valuesJson = formatValue(matches.map(m => m.value))
  const report = matches.map(m => `${m.path} = ${JSON.stringify(m.value)}`).join('\n')

  const expressionError = result && !result.ok ? result.error : null
  const errorPosition = expressionError ? jsonPathErrorPosition(expressionError) : undefined
  const expressionStatus = !expression.trim() ? 'Enter a JSONPath expression, for example $.store.book[*].title.' : expressionError

  let jsonStatus: React.ReactNode
  if (!check) {
    jsonStatus = <span className="text-dim">Paste JSON, or load the sample document.</span>
  } else if (check.ok) {
    jsonStatus = <span className="text-dim">Valid JSON.</span>
  } else {
    jsonStatus = (
      <span className="font-mono font-semibold text-bright">
        ⚠ Invalid JSON{check.line !== undefined ? ` at line ${check.line}, column ${check.column}` : ''}: {check.message}
      </span>
    )
  }

  return (
    <ToolLayout
      title="JSONPath Tester"
      description="Test JSONPath expressions against your JSON and see every match with its path"
      tag="json"
    >
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        {/* ── Left: JSON input ── */}
        <div className={`${CARD} space-y-3 p-4`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className={LABEL}>Input</h3>
            <button
              type="button"
              onClick={() => setJson(CHEAT_SHEET_DOCUMENT)}
              className={`rounded-md border border-border px-2 py-1 text-xs text-dim transition-colors hover:border-accent hover:text-bright ${FOCUS}`}
            >
              Load sample data
            </button>
          </div>
          <div ref={jsonFieldRef}>
            <TextAreaField
              label="JSON"
              value={json}
              onChange={setJson}
              className="textarea-base h-72 font-mono lg:h-[28rem]"
              placeholder='{"store": {"book": []}}'
            />
          </div>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div role="status" aria-live="polite" data-testid="jsonpath-json-status" className="min-h-[1.25rem] text-xs">
              {jsonStatus}
            </div>
            {check && !check.ok && check.offset !== undefined && (
              <button
                type="button"
                onClick={jumpToJsonError}
                className={`shrink-0 rounded-md border border-border px-2 py-1 text-xs text-dim transition-colors hover:border-accent hover:text-bright ${FOCUS}`}
              >
                Jump to error
              </button>
            )}
          </div>
        </div>

        {/* ── Right: query and results ── */}
        <div className="space-y-4 lg:sticky lg:top-20">
          <div className={`${CARD} space-y-3 p-4`}>
            <label htmlFor="jsonpath-expression" className={`${LABEL} block`}>
              JSONPath expression
            </label>
            <input
              id="jsonpath-expression"
              type="text"
              value={expression}
              onChange={e => setExpression(e.target.value)}
              placeholder="$.store.book[?(@.price < 10)].title"
              autoComplete="off"
              spellCheck={false}
              aria-invalid={expressionError || !expression.trim() ? true : undefined}
              aria-describedby="jsonpath-expression-status"
              className={`w-full rounded-lg border bg-bg px-3 py-2.5 font-mono text-sm text-bright ${FOCUS} ${
                expressionError ? 'border-red-400' : 'border-border'
              }`}
            />
            <div id="jsonpath-expression-status" role="status" aria-live="polite" data-testid="jsonpath-expression-status" className="min-h-[1.25rem] text-xs">
              {!check ? (
                <span className="text-dim">Add some JSON to run the expression.</span>
              ) : !check.ok ? (
                <span className="text-dim">Fix the JSON on the left to run the expression.</span>
              ) : expressionStatus ? (
                <span className="font-mono font-semibold text-bright">{expressionError ? `Expression error: ${expressionStatus}` : expressionStatus}</span>
              ) : (
                <span className="text-dim">
                  {matches.length} {matches.length === 1 ? 'match' : 'matches'}.
                </span>
              )}
              {expressionError && errorPosition !== undefined && <ExpressionPointer expression={expression} position={errorPosition} />}
            </div>
            <div role="group" aria-label="Example expressions" className="flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-3">
              <span className="text-[11px] text-dim">Examples</span>
              {PRESETS.map(preset => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setExpression(preset.expression)}
                  aria-pressed={expression === preset.expression}
                  className={`rounded-md border px-2 py-1 font-mono text-xs transition-colors ${FOCUS} ${
                    expression === preset.expression
                      ? 'border-accent bg-accent/10 text-bright'
                      : 'border-border text-dim hover:border-accent hover:text-bright'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <section aria-labelledby="jsonpath-matches-heading" className={`${CARD} space-y-3 p-4`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <h3 id="jsonpath-matches-heading" className={LABEL}>
                  Matches
                </h3>
                {result && result.ok && (
                  <span data-testid="jsonpath-count" className="rounded-md bg-bg px-2 py-0.5 font-mono text-xs font-semibold text-bright">
                    {matches.length}
                  </span>
                )}
              </div>
              <div role="group" aria-label="Result view" className="flex overflow-hidden rounded-lg border border-border text-xs">
                {(
                  [
                    ['matches', 'List'],
                    ['json', 'JSON'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={view === id}
                    onClick={() => setView(id)}
                    className={`px-3 py-1 transition-colors ${FOCUS} ${view === id ? 'bg-accent/10 font-semibold text-bright' : 'text-dim hover:text-bright'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {result && result.ok && result.truncated && (
              <p role="status" className="text-xs text-dim">
                Showing the first {MAX_RESULTS} matches only. Narrow the expression to see the rest.
              </p>
            )}

            {!result || !result.ok ? (
              <p className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-sm text-dim">
                {!check
                  ? 'Results appear here once there is JSON and an expression.'
                  : !check.ok
                    ? 'Fix the JSON to see matches.'
                    : 'Fix the expression to see matches.'}
              </p>
            ) : matches.length === 0 ? (
              <p role="status" className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-sm text-dim">
                No matches: the expression is valid but selects nothing in this JSON.
              </p>
            ) : (
              <>
                <div className="flex flex-wrap gap-2">
                  <Copy text={valuesJson} what="matched values as JSON" label="Copy values" />
                  <Copy text={report} what="paths and values" label="Copy paths and values" />
                </div>
                {view === 'matches' ? (
                  <ul
                    data-testid="jsonpath-matches"
                    className="max-h-[min(26rem,55vh)] divide-y divide-border overflow-y-auto rounded-lg border border-border font-mono text-xs"
                  >
                    {matches.map((match, i) => (
                      <li key={`${i}:${match.path}`} className="flex items-start justify-between gap-2 px-3 py-2">
                        <div className="min-w-0 space-y-1">
                          <code className="break-all text-accent">{match.path}</code>
                          <pre className="whitespace-pre-wrap break-all text-bright">{formatValue(match.value)}</pre>
                        </div>
                        <Copy text={formatValue(match.value)} what={`value at ${match.path}`} />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <pre
                    data-testid="jsonpath-json-output"
                    tabIndex={0}
                    aria-label="Matched values as JSON"
                    className={`max-h-[min(26rem,55vh)] overflow-auto whitespace-pre rounded-lg border border-border bg-bg p-3 font-mono text-xs text-bright ${FOCUS}`}
                  >
                    {valuesJson}
                  </pre>
                )}
              </>
            )}
          </section>
        </div>
      </div>

      <details className={`${CARD} mt-4 p-4`} data-testid="jsonpath-cheatsheet">
        <summary className={`cursor-pointer text-sm font-semibold text-bright ${FOCUS}`}>Syntax cheat sheet</summary>
        <p className="mt-2 text-xs text-dim">
          Every example below runs against the sample data. Select Try to put it in the expression field.
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[34rem] border-collapse text-left text-xs">
            <caption className="sr-only">Supported JSONPath syntax</caption>
            <thead>
              <tr className="border-b border-border text-dim">
                <th scope="col" className="py-1.5 pr-3 font-semibold">Syntax</th>
                <th scope="col" className="py-1.5 pr-3 font-semibold">Meaning</th>
                <th scope="col" className="py-1.5 font-semibold">Example</th>
              </tr>
            </thead>
            <tbody>
              {JSONPATH_CHEAT_SHEET.map(entry => (
                <tr key={entry.syntax} className="border-b border-border/60 align-top">
                  <td className="py-2 pr-3 font-mono font-semibold text-bright">{entry.syntax}</td>
                  <td className="py-2 pr-3 text-dim">{entry.description}</td>
                  <td className="py-2">
                    <button
                      type="button"
                      onClick={() => setExpression(entry.example)}
                      aria-label={`Try ${entry.example}`}
                      className={`rounded-md border border-border px-2 py-1 text-left font-mono text-dim transition-colors hover:border-accent hover:text-bright ${FOCUS}`}
                    >
                      {entry.example}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-dim">Not supported: functions such as length(), and script expressions like [(@.length-1)].</p>
      </details>
    </ToolLayout>
  )
}
