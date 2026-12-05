import { useMemo, useState } from 'react'
import ToolLayout from '../../ToolLayout'
import OutputPanel from '../../ui/OutputPanel'
import TextAreaField from '../../ui/TextAreaField'
import StatCard from '../../ui/StatCard'
import {
  convertUrl,
  formatSignedPercent,
  looksDoubleEncoded,
  looksPercentEncoded,
  URL_EXAMPLES,
  type UrlMode,
  type UrlScope,
} from '../../../utils/urlCodec'
import { AlertCircle, ArrowLeftRight, CheckCircle2, Lightbulb, Sparkles } from 'lucide-react'

const MODES: ReadonlyArray<{ value: UrlMode; label: string }> = [
  { value: 'encode', label: 'Encode' },
  { value: 'decode', label: 'Decode' },
]

const SCOPES: ReadonlyArray<{ value: UrlScope; label: string; fn: string; keeps: string }> = [
  {
    value: 'component',
    label: 'Component',
    fn: 'encodeURIComponent',
    keeps: 'Escapes everything except A-Z a-z 0-9 - _ . ! ~ * \' ( ). Use it for a single query value or path segment.',
  },
  {
    value: 'full',
    label: 'Full URL',
    fn: 'encodeURI',
    keeps: 'Also keeps : / ? # [ ] @ & = + $ , ; so the URL keeps its structure. Use it for a whole address.',
  },
]

const COMMON = [
  { char: 'Space', encoded: '%20' },
  { char: '&', encoded: '%26' },
  { char: '=', encoded: '%3D' },
  { char: '+', encoded: '%2B' },
  { char: '#', encoded: '%23' },
  { char: '/', encoded: '%2F' },
  { char: '?', encoded: '%3F' },
  { char: '@', encoded: '%40' },
]

const checkboxClass =
  'flex items-center gap-2 text-xs text-dim hover:text-bright cursor-pointer px-2.5 py-1.5 rounded-lg bg-muted/40 focus-within:ring-2 focus-within:ring-accent'
const ringClass = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent'

export default function UrlEncoderDecoder() {
  const [mode, setMode] = useState<UrlMode>('encode')
  const [scope, setScope] = useState<UrlScope>('component')
  const [plusAsSpace, setPlusAsSpace] = useState(false)
  const [highlight, setHighlight] = useState(false)
  const [input, setInput] = useState('')

  const result = useMemo(() => convertUrl({ mode, text: input, scope, plusAsSpace }), [mode, input, scope, plusAsSpace])

  const output = result.kind === 'ok' ? result.output : ''
  const showEncodedHint = mode === 'encode' && looksPercentEncoded(input)
  const showDoubleHint = mode === 'decode' && result.kind === 'ok' && looksDoubleEncoded(result.output)
  const scopeInfo = SCOPES.find((s) => s.value === scope) ?? SCOPES[0]

  const swap = () => {
    if (!output) return
    setInput(output)
    setMode(mode === 'encode' ? 'decode' : 'encode')
  }

  const loadExample = (id: string) => {
    const ex = URL_EXAMPLES.find((e) => e.id === id)
    if (!ex) return
    setMode(ex.mode)
    setScope(ex.scope)
    setPlusAsSpace(ex.plusAsSpace)
    setInput(ex.text)
  }

  const changedLabel = mode === 'encode' ? 'Characters escaped' : 'Characters decoded'
  const resultLabel = mode === 'encode' ? 'Encoded Output' : 'Decoded Output'

  return (
    <ToolLayout
      title="URL Encoder / Decoder"
      description="Percent-encode or decode URLs and query string values, live and entirely in your browser."
      tag="encode"
    >
      <div className="space-y-4">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 p-3 bg-surface rounded-xl shadow-soft">
          <div role="group" aria-label="Mode" className="inline-flex rounded-lg bg-muted/40 p-1 gap-1">
            {MODES.map((m) => (
              <button
                key={m.value}
                type="button"
                aria-pressed={mode === m.value}
                onClick={() => setMode(m.value)}
                className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${ringClass} ${
                  mode === m.value ? 'bg-accent text-accent-fg shadow-soft' : 'text-dim hover:text-bright'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {mode === 'encode' && (
            <div role="group" aria-label="Encoding scope" className="inline-flex rounded-lg bg-muted/40 p-1 gap-1">
              {SCOPES.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  aria-pressed={scope === s.value}
                  onClick={() => setScope(s.value)}
                  className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${ringClass} ${
                    scope === s.value ? 'bg-accent text-accent-fg shadow-soft' : 'text-dim hover:text-bright'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}

          <div role="group" aria-label="Options" className="flex flex-wrap items-center gap-2">
            <label className={checkboxClass}>
              <input
                type="checkbox"
                checked={plusAsSpace}
                onChange={(e) => setPlusAsSpace(e.target.checked)}
                className="accent-accent"
              />
              Form encoding (+ means space)
            </label>
            <label className={checkboxClass}>
              <input
                type="checkbox"
                checked={highlight}
                onChange={(e) => setHighlight(e.target.checked)}
                className="accent-accent"
              />
              Highlight changes
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
            <button
              type="button"
              onClick={swap}
              disabled={!output}
              title="Move the output to the input and flip the mode"
              className={`btn-ghost text-xs disabled:opacity-50 disabled:cursor-not-allowed ${ringClass}`}
            >
              <ArrowLeftRight size={13} aria-hidden="true" />
              Swap
            </button>
            <button
              type="button"
              onClick={() => setInput('')}
              disabled={!input}
              className={`btn-ghost text-xs disabled:opacity-50 disabled:cursor-not-allowed ${ringClass}`}
            >
              Clear
            </button>
          </div>
        </div>

        {/* Plain-words explanation of the active setting */}
        <p className="text-xs text-dim px-1">
          {mode === 'encode' ? (
            <>
              <code className="font-mono text-bright">{scopeInfo.fn}</code>: {scopeInfo.keeps}
            </>
          ) : (
            <>
              <code className="font-mono text-bright">decodeURIComponent</code>: turns every <code className="font-mono text-bright">%XX</code> escape
              back into its character (UTF-8). Turn on form encoding to read <code className="font-mono text-bright">+</code> as a space.
            </>
          )}
        </p>

        {/* Examples */}
        <div className="flex flex-wrap items-center gap-2 px-1">
          <span className="text-xs text-dim">Try an example:</span>
          {URL_EXAMPLES.map((ex) => (
            <button
              key={ex.id}
              type="button"
              onClick={() => loadExample(ex.id)}
              className={`btn-ghost text-xs !px-2.5 !py-1 ${ringClass}`}
            >
              <Sparkles size={12} aria-hidden="true" />
              {ex.label}
            </button>
          ))}
        </div>

        {showEncodedHint && (
          <div role="status" className="flex flex-wrap items-center gap-3 rounded-xl bg-accent-soft px-3.5 py-2.5 text-sm text-bright">
            <Lightbulb size={16} className="text-accent shrink-0" aria-hidden="true" />
            <span>This looks percent-encoded already. Do you want to decode it instead?</span>
            <button type="button" onClick={() => setMode('decode')} className={`btn-ghost text-xs ml-auto ${ringClass}`}>
              Switch to Decode
            </button>
          </div>
        )}

        {/* Input / output */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          <div className="rounded-xl bg-surface shadow-soft p-4">
            <TextAreaField
              label={mode === 'encode' ? 'Plain Text or URL' : 'Percent-encoded Input'}
              value={input}
              onChange={setInput}
              placeholder={
                mode === 'encode'
                  ? 'Type or paste text to encode, e.g. name=John Doe&city=São Paulo'
                  : 'Paste an encoded string, e.g. name%3DJohn%20Doe'
              }
              className="textarea-base h-56"
            />
          </div>

          {output ? (
            <OutputPanel label={resultLabel} value={output} heightClass="min-h-[14rem] max-h-[28rem]" />
          ) : (
            <div className="rounded-xl bg-surface shadow-soft overflow-hidden">
              <div className="flex items-center gap-2 px-4 py-2.5 border-b border-border/70">
                <span
                  className={`w-2 h-2 rounded-full ${result.kind === 'error' ? 'bg-rose-500' : 'bg-muted'}`}
                  aria-hidden="true"
                />
                <h2 className="text-xs font-semibold text-dim">{resultLabel}</h2>
              </div>
              <div className="p-4 min-h-[14rem]">
                {result.kind === 'error' ? (
                  <div className="flex items-start gap-2 text-rose-600 dark:text-rose-400 bg-rose-500/10 p-3 rounded-lg border border-rose-500/20">
                    <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                    <div>
                      <div className="font-semibold text-sm mb-1">{result.title}</div>
                      <div className="break-words text-sm">{result.message}</div>
                    </div>
                  </div>
                ) : (
                  <div className="flex h-44 flex-col items-center justify-center gap-2 text-center text-dim">
                    <Sparkles size={20} className="text-accent" aria-hidden="true" />
                    <p className="text-sm">
                      {mode === 'encode' ? 'Your encoded result appears here as you type.' : 'The decoded text appears here as you type.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => loadExample(mode === 'encode' ? 'query' : 'form')}
                      className={`text-xs text-accent underline underline-offset-2 rounded ${ringClass}`}
                    >
                      Try an example
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Status, hints and stats */}
        <div aria-live="polite" className="space-y-3">
          {result.kind === 'error' && (
            <div className="flex items-start gap-2 text-sm text-dim">
              <AlertCircle size={16} className="text-rose-500 mt-0.5 shrink-0" aria-hidden="true" />
              <span>
                {result.title} at offset {result.offset}. The bad part is <code className="font-mono text-bright">{result.sequence}</code>.
              </span>
            </div>
          )}
          {result.kind === 'ok' && (
            <>
              <div className="flex items-center gap-2 text-sm text-dim">
                <CheckCircle2 size={16} className="text-emerald-500" aria-hidden="true" />
                <span>
                  {mode === 'encode' ? 'Encoded' : 'Decoded'} {input.length} {input.length === 1 ? 'character' : 'characters'} into {output.length}
                  {result.changedChars === 0
                    ? '. Nothing needed changing.'
                    : `. ${result.changedChars} ${result.changedChars === 1 ? 'character was' : 'characters were'} ${mode === 'encode' ? 'escaped' : 'decoded'}.`}
                </span>
              </div>
              {showDoubleHint && (
                <div className="flex flex-wrap items-center gap-3 rounded-xl bg-accent-soft px-3.5 py-2.5 text-sm text-bright">
                  <Lightbulb size={16} className="text-accent shrink-0" aria-hidden="true" />
                  <span>The result still contains %XX escapes. It may have been encoded twice.</span>
                  <button type="button" onClick={swap} className={`btn-ghost text-xs ml-auto ${ringClass}`}>
                    Decode again
                  </button>
                </div>
              )}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <StatCard label="Input chars" value={input.length.toLocaleString('en-US')} valueClassName="text-sm font-semibold" />
                <StatCard label="Output chars" value={output.length.toLocaleString('en-US')} valueClassName="text-sm font-semibold" />
                <StatCard
                  label={changedLabel}
                  value={result.changedChars.toLocaleString('en-US')}
                  subtext={`${result.percentSequences.toLocaleString('en-US')} %XX ${result.percentSequences === 1 ? 'sequence' : 'sequences'}`}
                  valueClassName="text-sm font-semibold"
                />
                <StatCard
                  label="Length change"
                  value={formatSignedPercent(input.length, output.length)}
                  valueClassName="text-sm font-semibold"
                />
              </div>
            </>
          )}
        </div>

        {/* Highlighted view */}
        {highlight && result.kind === 'ok' && (
          <section aria-label="Highlighted changes" className="rounded-xl bg-surface shadow-soft overflow-hidden">
            <div className="px-4 py-2.5 border-b border-border/70">
              <h2 className="text-xs font-semibold text-dim">
                {mode === 'encode' ? 'Escaped characters are highlighted' : 'Decoded characters are highlighted'}
              </h2>
            </div>
            <pre
              data-testid="url-highlight"
              className="p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap break-all text-bright max-h-[20rem] overflow-auto"
            >
              {result.segments.map((seg, i) =>
                seg.changed ? (
                  <mark key={i} className="bg-accent-soft text-bright rounded px-0.5 underline decoration-accent decoration-2 underline-offset-2">
                    {seg.text}
                  </mark>
                ) : (
                  <span key={i}>{seg.text}</span>
                ),
              )}
            </pre>
          </section>
        )}

        {/* Character reference */}
        <section aria-labelledby="url-common-heading">
          <h2 id="url-common-heading" className="text-xs font-semibold text-dim mb-2 px-1">
            Common encodings
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {COMMON.map(({ char, encoded }) => (
              <div key={char} className="rounded-lg bg-surface shadow-soft p-3 flex items-center justify-between gap-2">
                <span className="font-mono text-sm text-bright">{char}</span>
                <span className="font-mono text-xs text-dim" aria-hidden="true">
                  →
                </span>
                <span className="font-mono text-xs text-dim">{encoded}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </ToolLayout>
  )
}
