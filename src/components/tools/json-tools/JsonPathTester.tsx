import { useMemo, useState } from 'react'
import ToolLayout from '../../ToolLayout'
import CopyButton from '../../CopyButton'
import ErrorBanner from '../../ui/ErrorBanner'
import StatCard from '../../ui/StatCard'
import TextAreaField from '../../ui/TextAreaField'
import TextInputField from '../../ui/TextInputField'
import { MAX_RESULTS, queryJsonPathText } from '../../../utils/jsonPath'

const SAMPLE_JSON = `{
  "store": {
    "book": [
      { "category": "reference", "author": "Nigel Rees", "title": "Sayings of the Century", "price": 8.95 },
      { "category": "fiction", "author": "Evelyn Waugh", "title": "Sword of Honour", "price": 12.99 },
      { "category": "fiction", "author": "Herman Melville", "title": "Moby Dick", "isbn": "0-553-21311-3", "price": 8.99 }
    ],
    "bicycle": { "color": "red", "price": 19.95 }
  }
}`

const PRESETS: { label: string; expression: string }[] = [
  { label: 'Cheap books', expression: '$.store.book[?(@.price < 10)].title' },
  { label: 'All prices', expression: '$..price' },
  { label: 'Last book', expression: '$.store.book[-1]' },
  { label: 'First two', expression: '$.store.book[0:2].author' },
  { label: 'Has ISBN', expression: '$.store.book[?(@.isbn)].title' },
  { label: 'Fiction under 10', expression: "$.store.book[?(@.category == 'fiction' && @.price < 10)].title" },
]

function formatValue(value: unknown): string {
  return JSON.stringify(value, null, 2)
}

export default function JsonPathTester() {
  const [json, setJson] = useState(SAMPLE_JSON)
  const [expression, setExpression] = useState(PRESETS[0].expression)

  const result = useMemo(() => queryJsonPathText(json, expression), [json, expression])

  const report = result.ok
    ? result.matches.map(m => `${m.path} = ${JSON.stringify(m.value)}`).join('\n')
    : ''
  const valuesJson = result.ok ? formatValue(result.matches.map(m => m.value)) : ''

  return (
    <ToolLayout
      title="JSONPath Tester"
      description="Test JSONPath expressions against your JSON and see every match with its path"
      tag="json"
    >
      <div className="space-y-5">
        <TextAreaField
          label="JSON"
          value={json}
          onChange={setJson}
          className="textarea-base h-64 font-mono"
          placeholder='{"store": {"book": []}}'
        />

        <div className="space-y-2">
          <TextInputField
            label="JSONPath expression"
            value={expression}
            onChange={setExpression}
            placeholder="$.store.book[?(@.price < 10)].title"
            className="input-base font-mono"
            spellCheck={false}
            autoComplete="off"
          />
          <div className="flex flex-wrap gap-2" role="group" aria-label="Example expressions">
            {PRESETS.map(preset => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setExpression(preset.expression)}
                className="text-xs font-mono px-2 py-1 border border-border rounded text-dim hover:text-bright"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {!result.ok && <ErrorBanner message={result.error} />}

        {result.ok && (
          <section aria-labelledby="jsonpath-matches-heading" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="jsonpath-matches-heading" className="text-sm font-semibold">
                Matches
              </h2>
              {result.matches.length > 0 && (
                <div className="flex gap-2">
                  <CopyButton text={valuesJson} label="Copy values" />
                  <CopyButton text={report} label="Copy paths and values" />
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs font-mono max-w-xs">
              <StatCard label="Matches" value={result.matches.length} />
            </div>

            {result.truncated && (
              <ErrorBanner message={`Showing the first ${MAX_RESULTS} matches only. Narrow the expression to see the rest.`} />
            )}

            {result.matches.length === 0 ? (
              <p role="status" className="text-sm text-dim">
                No matches: the expression is valid but selects nothing in this JSON.
              </p>
            ) : (
              <ul data-testid="jsonpath-matches" className="divide-y divide-border border border-border rounded text-xs font-mono">
                {result.matches.map((match, i) => (
                  <li key={`${i}:${match.path}`} className="px-3 py-2 space-y-1">
                    <code className="text-accent break-all">{match.path}</code>
                    <pre className="whitespace-pre-wrap break-all text-bright">{formatValue(match.value)}</pre>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
    </ToolLayout>
  )
}
