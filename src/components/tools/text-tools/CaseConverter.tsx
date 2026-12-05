import { useMemo, useState } from 'react'
import { CheckCircle2, Sparkles, Type } from 'lucide-react'
import ToolLayout from '../../ToolLayout'
import CopyButton from '../../CopyButton'
import OutputPanel from '../../ui/OutputPanel'
import StatCard from '../../ui/StatCard'
import TextAreaField from '../../ui/TextAreaField'
import { countWords } from '../../../utils/text'
import {
  CASE_EXAMPLES,
  CASE_GROUPS,
  CASE_MODES,
  convertAll,
  type CaseMode,
} from '../../../utils/caseConvert'

const DEFAULT_INPUT = 'parseHTTPResponse2xx from the toolbox'
const ROW_PREVIEW_LIMIT = 400

const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent'

export default function CaseConverter() {
  const [input, setInput] = useState(DEFAULT_INPUT)
  const [mode, setMode] = useState<CaseMode>('camel')

  const all = useMemo(() => convertAll(input), [input])
  const output = all[mode]
  const active = CASE_MODES.find((m) => m.value === mode) ?? CASE_MODES[0]
  const lineCount = input ? input.split(/\r?\n/).length : 0
  const hasInput = input.trim().length > 0
  const words = countWords(input)

  return (
    <ToolLayout
      title="Case Converter"
      description="Convert text between uppercase, lowercase, camelCase, snake_case and more"
      tag="text"
    >
      <div className="space-y-4">
        {/* Mode selector */}
        <section aria-label="Case mode" className="rounded-xl bg-surface shadow-soft p-3.5">
          <div className="grid grid-cols-1 lg:grid-cols-[auto_1fr] gap-x-8 gap-y-3">
            {CASE_GROUPS.map((group) => (
              <div key={group.id} role="group" aria-label={group.label} className="min-w-0">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-dim mb-1.5">{group.label}</div>
                <div className="flex flex-wrap gap-1.5">
                  {CASE_MODES.filter((m) => m.group === group.id).map((m) => (
                    <button
                      key={m.value}
                      type="button"
                      aria-pressed={mode === m.value}
                      onClick={() => setMode(m.value)}
                      className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${focusRing} ${
                        mode === m.value ? 'bg-accent text-accent-fg shadow-soft' : 'bg-muted/40 text-dim hover:text-bright'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Input and main output */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          <div className="rounded-xl bg-surface shadow-soft p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h2 className="text-xs font-semibold text-dim">Your text</h2>
              <div className="flex flex-wrap gap-1.5 text-[11px] font-mono text-dim" aria-label="Input counts" role="group">
                <span className="px-2 py-0.5 rounded-full bg-border/60">{input.length} chars</span>
                <span className="px-2 py-0.5 rounded-full bg-border/60">{words} {words === 1 ? 'word' : 'words'}</span>
                <span className="px-2 py-0.5 rounded-full bg-border/60">{lineCount} {lineCount === 1 ? 'line' : 'lines'}</span>
              </div>
            </div>
            <TextAreaField
              label="Input"
              value={input}
              onChange={setInput}
              className="textarea-base h-48"
              placeholder="Paste any text, variable name, slug, or sentence..."
            />
            <div className="mt-3 flex flex-wrap items-center gap-1.5" role="group" aria-label="Example inputs">
              <span className="text-xs text-dim mr-1">Try an example:</span>
              {CASE_EXAMPLES.map((ex) => (
                <button
                  key={ex.label}
                  type="button"
                  onClick={() => setInput(ex.text)}
                  className={`px-2.5 py-1 rounded-full text-xs bg-muted/40 text-dim hover:text-bright ${focusRing}`}
                >
                  {ex.label}
                </button>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-dim">Each line is converted on its own. Nothing leaves your browser.</p>
          </div>

          <div className="space-y-3">
            <OutputPanel
              label={`Converted output (${active.label})`}
              value={output}
              placeholder="Converted text will appear here..."
              heightClass="h-48"
              surface="surface"
            />
            <div aria-live="polite" className="space-y-3">
              <div className="flex items-center gap-2 text-sm text-dim">
                {hasInput ? (
                  <>
                    <CheckCircle2 size={16} className="text-emerald-500 shrink-0" aria-hidden="true" />
                    <span>
                      Converted {lineCount} {lineCount === 1 ? 'line' : 'lines'} to {active.label}.
                    </span>
                  </>
                ) : (
                  <span>Type or paste text to see it in every case.</span>
                )}
              </div>
              <div className="grid grid-cols-3 gap-3 text-xs font-mono">
                <StatCard label="Active mode" value={active.label} valueClassName="text-sm font-semibold break-all" />
                <StatCard label="Output length" value={`${output.length} chars`} valueClassName="text-sm font-semibold" />
                <StatCard label="Output lines" value={output ? output.split('\n').length : 0} valueClassName="text-sm font-semibold" />
              </div>
            </div>
          </div>
        </div>

        {/* All conversions */}
        <section aria-labelledby="all-conversions-title" className="rounded-xl bg-surface shadow-soft p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
            <h2 id="all-conversions-title" className="text-sm font-semibold text-bright">All conversions</h2>
            <p className="text-xs text-dim">Select a row to use it as the main output, or copy it directly.</p>
          </div>
          {hasInput ? (
            <ul className="grid grid-cols-1 lg:grid-cols-2 gap-2" data-testid="all-conversions">
              {CASE_MODES.map((m) => {
                const text = all[m.value]
                const preview = text.length > ROW_PREVIEW_LIMIT ? `${text.slice(0, ROW_PREVIEW_LIMIT)}…` : text
                const selected = m.value === mode
                return (
                  <li
                    key={m.value}
                    className={`flex items-stretch gap-1 rounded-lg border transition-colors ${
                      selected ? 'border-accent bg-accent-soft' : 'border-border/70 bg-muted/20 hover:border-border'
                    }`}
                  >
                    <button
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setMode(m.value)}
                      className={`min-w-0 flex-1 text-left rounded-lg px-3 py-2 ${focusRing}`}
                    >
                      <span className="block text-[11px] font-semibold text-dim">{m.label}</span>
                      <span className="block mt-0.5 font-mono text-xs text-bright whitespace-pre-wrap break-all line-clamp-3">
                        {preview || ' '}
                      </span>
                    </button>
                    <div className="flex items-center pr-2">
                      <CopyButton
                        text={text}
                        disabled={!text}
                        aria-label={`Copy ${m.label} result`}
                        className="!text-dim hover:!text-bright"
                      />
                    </div>
                  </li>
                )
              })}
            </ul>
          ) : (
            <div className="flex flex-col items-center justify-center gap-2 py-8 text-center text-dim">
              <Type size={22} className="text-accent" aria-hidden="true" />
              <p className="text-sm">Your text in all {CASE_MODES.length} cases appears here as you type.</p>
              <button
                type="button"
                onClick={() => setInput(CASE_EXAMPLES[1].text)}
                className={`inline-flex items-center gap-1.5 text-xs text-accent underline underline-offset-2 rounded ${focusRing}`}
              >
                <Sparkles size={13} aria-hidden="true" />
                Try an example
              </button>
            </div>
          )}
        </section>
      </div>
    </ToolLayout>
  )
}
