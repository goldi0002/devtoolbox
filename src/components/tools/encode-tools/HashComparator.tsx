import { useId, useMemo, useState } from 'react'
import { ArrowLeftRight, CheckCircle2, ClipboardPaste, Equal, Hourglass, Sparkles, XCircle } from 'lucide-react'
import ToolLayout from '../../ToolLayout'
import SectionPanel from '../../ui/SectionPanel'
import StatCard from '../../ui/StatCard'
import CopyButton from '../../CopyButton'
import {
  DEFAULT_OPTIONS,
  compareHashes,
  detectAlgorithm,
  detectionText,
  type CompareOptions,
  type DiffRun,
} from '../../../utils/hashCompare'

const H256 = '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824'
const EXAMPLES = {
  match: { a: `SHA256:${H256.toUpperCase()}  ubuntu.iso`, b: H256 },
  differ: { a: H256, b: `${H256.slice(0, 40)}f${H256.slice(41, 63)}5` },
} as const

const FOCUS = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-accent'
const SMALL_BTN = `inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs text-dim hover:text-bright disabled:opacity-50 disabled:hover:text-dim ${FOCUS}`
const CHIP = 'inline-flex items-center gap-1.5 rounded-full border border-border bg-bg px-2.5 py-1 text-xs text-bright'

const OPTION_LABELS: { key: keyof CompareOptions; label: string; hint: string }[] = [
  { key: 'ignoreCase', label: 'Ignore case', hint: 'Hex only. Base64 is case-sensitive.' },
  { key: 'ignoreWhitespace', label: 'Ignore whitespace', hint: 'Removes spaces and line breaks.' },
  { key: 'stripPrefixes', label: 'Strip prefixes', hint: 'sha256:, 0x, colons and a trailing filename.' },
]

function Runs({ runs }: { runs: DiffRun[] }) {
  return (
    <>
      {runs.map((r, i) =>
        r.diff ? (
          <mark key={i} className="rounded-sm bg-rose-500/30 px-px font-bold text-bright underline decoration-rose-500 decoration-2 underline-offset-2">
            {r.text}
          </mark>
        ) : (
          <span key={i}>{r.text}</span>
        ),
      )}
    </>
  )
}

interface InputCardProps {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
  normalized: string
  onSwap: () => void
}

function InputCard({ id, label, value, onChange, normalized, onSwap }: InputCardProps) {
  const [pasteError, setPasteError] = useState('')
  const detection = detectAlgorithm(normalized)
  const paste = async () => {
    try {
      onChange(await navigator.clipboard.readText())
      setPasteError('')
    } catch {
      setPasteError('Clipboard access was blocked. Paste with Ctrl/Cmd+V instead.')
    }
  }
  return (
    <SectionPanel
      label={label}
      dot={normalized ? 'bg-accent' : 'bg-dim'}
      action={
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          <button type="button" onClick={() => void paste()} className={SMALL_BTN} aria-label={`Paste into ${label}`}>
            <ClipboardPaste size={12} aria-hidden="true" />
            Paste
          </button>
          <button type="button" onClick={onSwap} className={SMALL_BTN} aria-label={`Swap Hash A and Hash B (from ${label})`}>
            <ArrowLeftRight size={12} aria-hidden="true" />
            Swap
          </button>
          <button type="button" onClick={() => onChange('')} disabled={!value} className={SMALL_BTN} aria-label={`Clear ${label}`}>
            Clear
          </button>
        </div>
      }
    >
      <label htmlFor={id} className="mb-1.5 block text-xs text-dim">
        {label}
      </label>
      <textarea
        id={id}
        value={value}
        onChange={e => onChange(e.target.value)}
        className="textarea-base h-28 break-all font-mono text-xs"
        placeholder="Paste a hash or checksum, e.g. sha256:2cf24dba…"
        spellCheck={false}
        autoComplete="off"
        autoCapitalize="off"
      />
      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
        <span className={CHIP}>{detectionText(detection, normalized.length)}</span>
        <span className="text-dim">{normalized.length} characters</span>
      </div>
      {pasteError && <p role="alert" className="mt-2 text-xs text-bright">{pasteError}</p>}
    </SectionPanel>
  )
}

export default function HashComparator() {
  const [left, setLeft] = useState('')
  const [right, setRight] = useState('')
  const [options, setOptions] = useState<CompareOptions>(DEFAULT_OPTIONS)
  const uid = useId()

  const result = useMemo(() => compareHashes(left, right, options), [left, right, options])
  const swap = () => {
    setLeft(right)
    setRight(left)
  }
  const load = (ex: { a: string; b: string }) => {
    setLeft(ex.a)
    setRight(ex.b)
  }
  const diff = result.status === 'mismatch' ? result.diff : null

  const headline =
    result.status === 'match' ? 'Match' : result.status === 'mismatch' ? 'No match' : 'Waiting for input'
  const tone =
    result.status === 'match'
      ? 'border-emerald-500/60 bg-emerald-500/10'
      : result.status === 'mismatch'
        ? 'border-rose-500/60 bg-rose-500/10'
        : 'border-border bg-surface'
  const Icon = result.status === 'match' ? CheckCircle2 : result.status === 'mismatch' ? XCircle : Hourglass

  return (
    <ToolLayout
      title="Hash Comparator"
      description="Compare two hashes or checksums after normalising case, whitespace, sha256: and 0x prefixes, colons and trailing filenames. Hex and Base64 forms of the same digest count as equal. Runs entirely in your browser."
      tag="encode"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <InputCard id={`${uid}-a`} label="Hash A" value={left} onChange={setLeft} normalized={result.a} onSwap={swap} />
          <InputCard id={`${uid}-b`} label="Hash B" value={right} onChange={setRight} normalized={result.b} onSwap={swap} />
        </div>

        <div
          aria-live="polite"
          data-testid="hash-comparison"
          data-status={result.status}
          className={`rounded-xl border-2 px-4 py-4 shadow-soft ${tone}`}
        >
          <div className="flex flex-wrap items-center gap-3">
            <Icon size={28} className="shrink-0 text-bright" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="text-2xl font-bold text-bright" data-testid="hash-headline">
                {headline}
              </p>
              <p className="break-words text-sm text-dim">{result.reason}</p>
              {result.status === 'mismatch' && result.hint && (
                <p className="mt-1 break-words text-sm text-bright" data-testid="hash-hint">{result.hint}</p>
              )}
              {result.status === 'match' && result.kind === 'encoding' && (
                <p className="mt-1 flex items-center gap-1.5 text-xs text-dim">
                  <Equal size={12} aria-hidden="true" />
                  Equal as bytes, not as text.
                </p>
              )}
            </div>
            {result.status === 'waiting' && (
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => load(EXAMPLES.match)} className={`${SMALL_BTN} text-bright`}>
                  <Sparkles size={12} aria-hidden="true" />
                  Load matching example
                </button>
                <button type="button" onClick={() => load(EXAMPLES.differ)} className={`${SMALL_BTN} text-bright`}>
                  <Sparkles size={12} aria-hidden="true" />
                  Load differing example
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
          <StatCard label="Length A" value={result.a.length} valueClassName="font-mono text-sm" />
          <StatCard label="Length B" value={result.b.length} valueClassName="font-mono text-sm" />
          <StatCard
            label="Differing characters"
            value={diff ? diff.count : result.status === 'match' ? 0 : '—'}
            valueClassName="font-mono text-sm"
          />
          <StatCard
            label="First difference"
            value={diff ? `Char ${diff.firstIndex + 1}` : '—'}
            valueClassName="font-mono text-sm"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
          <SectionPanel label="Normalisation" dot="bg-accent">
            <fieldset>
              <legend className="sr-only">Normalisation options</legend>
              <ul className="space-y-2">
                {OPTION_LABELS.map(o => (
                  <li key={o.key}>
                    <label className="flex cursor-pointer items-start gap-2.5 text-xs">
                      <input
                        type="checkbox"
                        checked={options[o.key]}
                        onChange={e => setOptions(prev => ({ ...prev, [o.key]: e.target.checked }))}
                        className={`mt-0.5 h-4 w-4 ${FOCUS}`}
                      />
                      <span>
                        <span className="font-medium text-bright">{o.label}</span>
                        <span className="block text-dim">{o.hint}</span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>
            <p className="mt-3 text-[11px] text-dim">
              This is an integrity check, not a secret check: values are compared as plain strings. A match only shows the two
              strings agree, so take the reference hash from a source you trust.
            </p>
          </SectionPanel>

          <SectionPanel label="Normalised values" dot="bg-accent">
            {[
              { name: 'A', value: result.a },
              { name: 'B', value: result.b },
            ].map(v => (
              <div key={v.name} className="mb-3 last:mb-0">
                <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-bright">Normalised {v.name}</span>
                  <CopyButton text={v.value} disabled={!v.value} aria-label={`Copy normalised ${v.name}`} />
                </div>
                <code
                  data-testid={`normalized-${v.name}`}
                  className="block min-h-[2.25rem] break-all rounded-lg border border-border bg-bg px-3 py-2 font-mono text-xs leading-relaxed text-bright"
                >
                  {v.value || <span className="text-dim">Nothing to show yet.</span>}
                </code>
              </div>
            ))}
          </SectionPanel>
        </div>

        {diff && (
          <SectionPanel label="Character-level differences" dot="bg-rose-500">
            <p className="mb-3 text-xs text-dim" data-testid="hash-diff-summary">
              {diff.count} differing {diff.count === 1 ? 'character' : 'characters'}; first at position {diff.firstIndex + 1}.
              Differences are bold, underlined and highlighted.
            </p>
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              {[
                { name: 'A', runs: diff.runsA },
                { name: 'B', runs: diff.runsB },
              ].map(v => (
                <div key={v.name} className="min-w-0">
                  <p className="mb-1 text-xs font-semibold text-bright">Hash {v.name}</p>
                  <code
                    data-testid={`diff-${v.name}`}
                    className="block break-all rounded-lg border border-border bg-bg px-3 py-2 font-mono text-xs leading-relaxed text-dim"
                  >
                    <Runs runs={v.runs} />
                  </code>
                </div>
              ))}
            </div>
          </SectionPanel>
        )}
      </div>
    </ToolLayout>
  )
}
