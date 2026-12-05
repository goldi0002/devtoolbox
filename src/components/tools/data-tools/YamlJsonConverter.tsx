import { useMemo, useState } from 'react'
import ToolLayout from '../../ToolLayout'
import CodeInput from '../../CodeInput'
import OutputPanel from '../../ui/OutputPanel'
import StatCard from '../../ui/StatCard'
import { AlertTriangle, ArrowLeftRight, CheckCircle2, CircleDashed, Info, Sparkles } from 'lucide-react'
import {
  DEFAULT_OPTIONS,
  EXAMPLES,
  convertYamlJson,
  defaultExample,
  formatBytes,
  ioStats,
  isExampleText,
  type YamlJsonDirection,
  type YamlJsonOptions,
  type YamlStyle,
} from '../../../utils/yamlJson'

const DIRECTIONS: ReadonlyArray<{ value: YamlJsonDirection; label: string }> = [
  { value: 'yaml-to-json', label: 'YAML ➔ JSON' },
  { value: 'json-to-yaml', label: 'JSON ➔ YAML' },
]

const STYLES: ReadonlyArray<{ value: YamlStyle; label: string }> = [
  { value: 'block', label: 'Block' },
  { value: 'flow', label: 'Flow' },
]

/** Fixed pane height so the two editors stay level and long documents scroll inside them. */
const PANE_HEIGHT = 420
const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent'
const CHECKBOX =
  'flex items-center gap-2 text-xs text-dim hover:text-bright cursor-pointer px-2.5 py-1.5 rounded-lg bg-muted/40 focus-within:ring-2 focus-within:ring-accent'

function segmentClass(active: boolean, size: 'md' | 'sm' = 'md') {
  return `${size === 'md' ? 'px-4 py-1.5 text-sm' : 'px-3 py-1 text-xs'} rounded-md font-medium transition-colors ${FOCUS} ${
    active ? 'bg-accent text-accent-fg shadow-soft' : 'text-dim hover:text-bright'
  }`
}

export default function YamlJsonConverter() {
  const [direction, setDirection] = useState<YamlJsonDirection>('yaml-to-json')
  const [input, setInput] = useState<string>(defaultExample('yaml-to-json').text)
  const [options, setOptions] = useState<YamlJsonOptions>(DEFAULT_OPTIONS)
  const [pane, setPane] = useState<'input' | 'output'>('input')

  const setOption = <K extends keyof YamlJsonOptions>(key: K, value: YamlJsonOptions[K]) =>
    setOptions((prev) => ({ ...prev, [key]: value }))

  const result = useMemo(() => convertYamlJson(direction, input, options), [direction, input, options])
  const output = result.ok === true ? result.output : ''
  const stats = useMemo(() => ioStats(input, output), [input, output])

  const fromLabel = direction === 'yaml-to-json' ? 'YAML' : 'JSON'
  const toLabel = direction === 'yaml-to-json' ? 'JSON' : 'YAML'

  const changeDirection = (next: YamlJsonDirection) => {
    if (next === direction) return
    setDirection(next)
    // An empty box or an untouched example is replaced by the matching example; real input is kept.
    if (!input.trim() || isExampleText(input)) setInput(defaultExample(next).text)
  }

  const swap = () => {
    if (!output) return
    setInput(output)
    setDirection(direction === 'yaml-to-json' ? 'json-to-yaml' : 'yaml-to-json')
  }

  const loadExample = (id: string) => {
    const example = EXAMPLES.find((e) => e.id === id)
    if (!example) return
    setDirection(example.direction)
    setInput(example.text)
  }

  const empty = result.ok === 'empty'
  const failed = result.ok === false
  const error = result.ok === false ? result.error : null

  const chipTone = empty
    ? 'border-border'
    : failed
      ? 'border-rose-500/50 bg-rose-500/10'
      : 'border-emerald-500/50 bg-emerald-500/10'

  const chipText = empty
    ? 'Empty'
    : failed
      ? `Invalid ${fromLabel}${error?.line ? ` · line ${error.line}${error.column ? `, column ${error.column}` : ''}` : ''}`
      : result.ok === true
        ? `Valid ${fromLabel} · ${result.summary}`
        : ''

  return (
    <ToolLayout
      title="YAML <-> JSON Converter"
      description="Convert bidirectionally between YAML and JSON formats with real-time validation, key sorting, and custom indentation."
      tag="data"
    >
      <div className="space-y-4">
        {/* Toolbar */}
        <div className="space-y-3 p-3 bg-surface rounded-xl shadow-soft">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <div role="group" aria-label="Direction" className="inline-flex rounded-lg bg-muted/40 p-1 gap-1">
              {DIRECTIONS.map((d) => (
                <button
                  key={d.value}
                  type="button"
                  aria-pressed={direction === d.value}
                  onClick={() => changeDirection(d.value)}
                  className={segmentClass(direction === d.value)}
                >
                  {d.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={swap}
              disabled={!output}
              title="Move the output into the input and flip the direction"
              className={`btn-ghost text-xs disabled:opacity-50 disabled:cursor-not-allowed ${FOCUS}`}
            >
              <ArrowLeftRight size={13} aria-hidden="true" />
              Swap
            </button>

            <div role="group" aria-label="Options" className="flex flex-wrap items-center gap-2 sm:ml-auto">
              <label className={CHECKBOX}>
                <input
                  type="checkbox"
                  checked={options.sortKeys}
                  onChange={(e) => setOption('sortKeys', e.target.checked)}
                  className="accent-accent"
                />
                Alphabetize keys
              </label>
              <label className={`${CHECKBOX} !cursor-default`}>
                <span>Indentation</span>
                <select
                  aria-label="Indentation"
                  value={options.indent}
                  onChange={(e) => setOption('indent', Number(e.target.value) === 4 ? 4 : 2)}
                  className={`bg-bg border border-border text-bright rounded px-2 py-0.5 text-xs ${FOCUS}`}
                >
                  <option value={2}>2 spaces</option>
                  <option value={4}>4 spaces</option>
                </select>
              </label>
              {direction === 'json-to-yaml' && (
                <>
                  <div role="group" aria-label="YAML style" className="inline-flex items-center rounded-lg bg-muted/40 p-0.5 gap-0.5">
                    {STYLES.map((s) => (
                      <button
                        key={s.value}
                        type="button"
                        aria-pressed={options.style === s.value}
                        onClick={() => setOption('style', s.value)}
                        className={segmentClass(options.style === s.value, 'sm')}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                  <label className={CHECKBOX}>
                    <input
                      type="checkbox"
                      checked={options.quoteStrings}
                      onChange={(e) => setOption('quoteStrings', e.target.checked)}
                      className="accent-accent"
                    />
                    Quote strings
                  </label>
                </>
              )}
            </div>
          </div>

          <div role="group" aria-label="Examples" className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs text-dim">
              <Sparkles size={13} className="text-accent" aria-hidden="true" />
              Examples
            </span>
            {EXAMPLES.map((e) => (
              <button
                key={e.id}
                type="button"
                onClick={() => loadExample(e.id)}
                className={`rounded-full border border-border px-2.5 py-1 text-xs text-dim hover:text-bright hover:bg-muted/40 transition-colors ${FOCUS}`}
              >
                {e.label}
              </button>
            ))}
          </div>
        </div>

        {/* Mobile switch between the two panes */}
        <div role="group" aria-label="Visible pane" className="lg:hidden inline-flex rounded-lg bg-muted/40 p-1 gap-1">
          {(['input', 'output'] as const).map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={pane === p}
              onClick={() => setPane(p)}
              className={segmentClass(pane === p)}
            >
              {p === 'input' ? `${fromLabel} input` : `${toLabel} output`}
            </button>
          ))}
        </div>

        {/* Input / output */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          <div className={`${pane === 'input' ? 'block' : 'hidden'} lg:block min-w-0`}>
            <CodeInput
              value={input}
              onChange={setInput}
              placeholder={direction === 'yaml-to-json' ? 'Paste YAML here, or pick an example above' : 'Paste a JSON object or array here, or pick an example above'}
              language={direction === 'yaml-to-json' ? 'yaml' : 'json'}
              label={`${fromLabel} input`}
              minHeight={`${PANE_HEIGHT}px`}
              maxHeight={`${PANE_HEIGHT}px`}
              uploadAccept=".yaml,.yml,.json,.txt"
            />

            {/* Validity chip and error detail */}
            <div aria-live="polite" className="mt-2 space-y-1.5 px-1">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-dim">
                <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-bright ${chipTone}`}>
                  {empty ? (
                    <CircleDashed size={12} aria-hidden="true" />
                  ) : failed ? (
                    <AlertTriangle size={12} className="text-rose-500" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 size={12} className="text-emerald-500" aria-hidden="true" />
                  )}
                  {chipText}
                </span>
                {result.ok === true && result.documents > 1 && <span>Multi-document YAML becomes a JSON array</span>}
              </div>
              {error && (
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
              {empty && <p className="text-xs text-dim">Paste {fromLabel}, upload a file or pick an example to see the {toLabel} here.</p>}
            </div>
          </div>

          <div className={`${pane === 'output' ? 'block' : 'hidden'} lg:block min-w-0`}>
            <OutputPanel
              label={`${toLabel} output`}
              value={output}
              language={direction === 'yaml-to-json' ? 'json' : 'yaml'}
              heightClass="h-[450px]"
              placeholder={
                failed
                  ? `Fix the ${fromLabel} error to see the ${toLabel} output.`
                  : `The converted ${toLabel} appears here as you type.`
              }
            />
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <StatCard label="Input size" value={result.ok === true ? formatBytes(stats.inputBytes) : '—'} valueClassName="text-sm font-semibold" />
          <StatCard label="Output size" value={result.ok === true ? formatBytes(stats.outputBytes) : '—'} valueClassName="text-sm font-semibold" />
          <StatCard
            label="Lines (in → out)"
            value={result.ok === true ? `${stats.inputLines} → ${stats.outputLines}` : '—'}
            valueClassName="text-sm font-semibold"
          />
          <StatCard label="Keys" value={result.ok === true ? result.stats.keys.toLocaleString('en-US') : '—'} valueClassName="text-sm font-semibold" />
          <StatCard label="Depth" value={result.ok === true ? result.stats.depth : '—'} valueClassName="text-sm font-semibold" />
        </div>

        {result.ok === true && result.notes.length > 0 && (
          <ul className="space-y-1.5">
            {result.notes.map((note) => (
              <li key={note} className="flex items-start gap-2 text-xs text-dim">
                <Info size={14} className="mt-px shrink-0 text-accent" aria-hidden="true" />
                <span>{note}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </ToolLayout>
  )
}
