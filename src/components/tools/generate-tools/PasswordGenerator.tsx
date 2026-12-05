import { useCallback, useEffect, useMemo, useState } from 'react'
import { Check, Dices, Download, Eye, EyeOff, KeyRound, RefreshCw, ShieldCheck, Trash2, Copy } from 'lucide-react'
import ToolLayout from '../../ToolLayout'
import CopyButton from '../../CopyButton'
import SectionPanel from '../../ui/SectionPanel'
import StatCard from '../../ui/StatCard'
import {
  CRACK_TIME_ASSUMPTION,
  DEFAULT_PASSPHRASE_OPTIONS,
  DEFAULT_PASSWORD_OPTIONS,
  MAX_BATCH,
  MAX_LENGTH,
  MAX_WORDS,
  MIN_BATCH,
  MIN_LENGTH,
  MIN_WORDS,
  SEPARATORS,
  activeCharsets,
  classSegments,
  clamp,
  createRandomInt,
  describeStrength,
  generatePassphrase,
  generatePassword,
  passphraseEntropy,
  passwordEntropy,
  poolSize,
  type CharClass,
  type PassphraseOptions,
  type PasswordOptions,
} from '../../../utils/passwordGenerator'
import { PASSPHRASE_WORDS } from '../../../utils/passphraseWords'

type Mode = 'password' | 'passphrase'

const randomInt = createRandomInt()

const LENGTH_PRESETS = [12, 16, 24, 32, 64]

const CLASS_STYLE: Record<CharClass, string> = {
  letter: 'text-bright',
  digit: 'text-accent',
  symbol: 'text-dim font-bold',
}

const METER_COLOR = ['bg-border', 'bg-rose-500', 'bg-amber-500', 'bg-amber-500', 'bg-accent', 'bg-emerald-500']

const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent'

const actionButton = `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${focusRing} disabled:opacity-50 disabled:cursor-not-allowed`

function downloadText(text: string, filename: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

/** Number input that lets you type freely and only commits in-range values; it snaps back on blur. */
function NumberInput({
  label,
  value,
  min,
  max,
  onCommit,
  className = 'w-20',
}: {
  label: string
  value: number
  min: number
  max: number
  onCommit: (n: number) => void
  className?: string
}) {
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <input
      type="number"
      inputMode="numeric"
      aria-label={label}
      min={min}
      max={max}
      value={draft ?? String(value)}
      onChange={(e) => {
        setDraft(e.target.value)
        const n = Number(e.target.value)
        if (e.target.value !== '' && Number.isInteger(n) && n >= min && n <= max) onCommit(n)
      }}
      onBlur={(e) => {
        if (e.target.value !== '') onCommit(clamp(Number(e.target.value), min, max))
        setDraft(null)
      }}
      className={`input-base ${className} text-center`}
    />
  )
}

function SliderField({
  label,
  unit,
  value,
  min,
  max,
  presets,
  onChange,
}: {
  label: string
  unit: string
  value: number
  min: number
  max: number
  presets?: number[]
  onChange: (n: number) => void
}) {
  return (
    <div>
      <div className="flex items-center justify-between gap-3 mb-2">
        <span className="text-xs font-semibold text-dim">{label}</span>
        <NumberInput label={`${label} (number)`} value={value} min={min} max={max} onCommit={onChange} />
      </div>
      <input
        type="range"
        aria-label={label}
        aria-valuetext={`${value} ${unit}`}
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className={`w-full cursor-pointer accent-[rgb(var(--color-accent-rgb))] ${focusRing} rounded`}
      />
      <div className="flex justify-between text-[11px] text-dim font-mono" aria-hidden="true">
        <span>{min}</span>
        <span>{max}</span>
      </div>
      {presets && (
        <div role="group" aria-label={`${label} presets`} className="mt-2 flex flex-wrap gap-1.5">
          {presets.map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={value === p}
              onClick={() => onChange(p)}
              className={`rounded-full px-3 py-1 text-xs font-mono transition-colors ${focusRing} ${
                value === p ? 'bg-accent text-accent-fg' : 'bg-muted/40 text-dim hover:text-bright'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function Switch({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string
  hint?: string
  checked: boolean
  onChange: (next: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition-colors ${focusRing} ${
        checked ? 'bg-accent-soft ring-1 ring-accent/40' : 'bg-muted/40 hover:bg-muted/60'
      }`}
    >
      <span className="min-w-0">
        <span className="block text-xs font-semibold text-bright">{label}</span>
        {hint && <span className="block text-[11px] text-dim font-mono truncate">{hint}</span>}
      </span>
      <span
        aria-hidden="true"
        className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${checked ? 'bg-accent' : 'bg-subtle/60'}`}
      >
        <span
          className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${checked ? 'left-[18px]' : 'left-0.5'}`}
        />
      </span>
    </button>
  )
}

function ColoredText({ text, hidden }: { text: string; hidden: boolean }) {
  if (hidden) return <span aria-hidden="true">{'•'.repeat(text.length)}</span>
  return (
    <>
      {classSegments(text).map((seg, i) => (
        <span key={i} className={CLASS_STYLE[seg.cls]}>
          {seg.text}
        </span>
      ))}
    </>
  )
}

export default function PasswordGenerator() {
  const [mode, setMode] = useState<Mode>('password')
  const [pw, setPw] = useState<PasswordOptions>(DEFAULT_PASSWORD_OPTIONS)
  const [pp, setPp] = useState<PassphraseOptions>(DEFAULT_PASSPHRASE_OPTIONS)
  const [value, setValue] = useState('')
  const [nonce, setNonce] = useState(0)
  const [hidden, setHidden] = useState(false)
  const [status, setStatus] = useState('')
  const [batchCount, setBatchCount] = useState(10)
  const [batch, setBatch] = useState<string[]>([])
  const [copiedAll, setCopiedAll] = useState(false)

  const make = useCallback(
    () => (mode === 'password' ? generatePassword(pw, randomInt) : generatePassphrase(pp, randomInt)),
    [mode, pw, pp],
  )

  // Passwords are only ever generated in an effect or handler, never during render, so the
  // pre-rendered HTML and the first client render match.
  useEffect(() => {
    setValue(make())
    setBatch([])
    setStatus(nonce === 0 ? '' : mode === 'password' ? 'New password generated' : 'New passphrase generated')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [make, nonce])

  const entropy = useMemo(
    () => (mode === 'password' ? passwordEntropy(pw) : passphraseEntropy(pp)),
    [mode, pw, pp],
  )
  const strength = describeStrength(entropy)
  const pool = mode === 'password' ? poolSize(pw) : PASSPHRASE_WORDS.length

  const updatePw = (patch: Partial<PasswordOptions>) => setPw((prev) => ({ ...prev, ...patch }))

  const toggleType = (key: 'uppercase' | 'lowercase' | 'numbers' | 'symbols', next: boolean) => {
    const candidate = { ...pw, [key]: next }
    if (activeCharsets(candidate).length === 0) {
      setStatus('At least one character type must stay on')
      return
    }
    setPw(candidate)
  }

  const copyText = async (text: string, message: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setStatus(message)
      return true
    } catch {
      setStatus('Copy failed. Select the text and copy it manually.')
      return false
    }
  }

  const runBatch = () => {
    const list = Array.from({ length: batchCount }, make)
    setBatch(list)
    setStatus(`Generated ${list.length} ${mode === 'password' ? 'passwords' : 'passphrases'}`)
  }

  const noun = mode === 'password' ? 'password' : 'passphrase'
  const typeOptions = [
    { key: 'uppercase', label: 'Uppercase', hint: 'A-Z' },
    { key: 'lowercase', label: 'Lowercase', hint: 'a-z' },
    { key: 'numbers', label: 'Numbers', hint: '0-9' },
    { key: 'symbols', label: 'Symbols', hint: '!@#$%^&*' },
  ] as const

  return (
    <ToolLayout
      title="Password Generator"
      description="Generate strong random passwords or passphrases with the Web Crypto API. Nothing is stored or sent anywhere."
      tag="generate"
    >
      <div className="space-y-4">
        {/* Toolbar: mode + status */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-surface rounded-xl shadow-soft">
          <div role="group" aria-label="Mode" className="inline-flex rounded-lg bg-muted/40 p-1 gap-1">
            {(['password', 'passphrase'] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                onClick={() => setMode(m)}
                className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${focusRing} ${
                  mode === m ? 'bg-accent text-accent-fg shadow-soft' : 'text-dim hover:text-bright'
                }`}
              >
                {m === 'password' ? 'Password' : 'Passphrase'}
              </button>
            ))}
          </div>
          <p role="status" aria-live="polite" data-testid="password-status" className="text-xs text-dim min-h-[1rem]">
            {status || (value ? `${strength.label} ${noun}, about ${Math.round(entropy)} bits of entropy` : '')}
          </p>
        </div>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start">
          {/* Result column (first in DOM so mobile shows it before the options) */}
          <div className="space-y-4 min-w-0 lg:col-start-2 lg:row-start-1">
            <SectionPanel
              title={mode === 'password' ? 'Your password' : 'Your passphrase'}
              dot="bg-emerald-500/80"
              action={
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-pressed={hidden}
                    aria-label={hidden ? `Show ${noun}` : `Hide ${noun}`}
                    onClick={() => setHidden((h) => !h)}
                    className={`${actionButton} bg-muted/40 text-dim hover:text-bright`}
                  >
                    {hidden ? <Eye size={14} aria-hidden="true" /> : <EyeOff size={14} aria-hidden="true" />}
                    <span>{hidden ? 'Show' : 'Hide'}</span>
                  </button>
                </div>
              }
            >
              <div
                data-testid="password-output"
                className="min-h-[5rem] flex items-center rounded-lg bg-bg/60 px-4 py-4 font-mono text-xl sm:text-2xl leading-relaxed tracking-wide break-all select-all"
              >
                {value ? (
                  <span className="min-w-0 break-all">
                    <ColoredText text={value} hidden={hidden} />
                  </span>
                ) : (
                  <span className="text-dim text-sm">Generating…</span>
                )}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!value}
                  onClick={() => void copyText(value, `Copied ${noun} to clipboard`)}
                  className={`${actionButton} bg-accent text-accent-fg hover:brightness-110`}
                >
                  <Copy size={14} aria-hidden="true" /> Copy
                </button>
                <button
                  type="button"
                  onClick={() => setNonce((n) => n + 1)}
                  className={`${actionButton} bg-muted/40 text-bright hover:bg-muted/60`}
                >
                  <RefreshCw size={14} aria-hidden="true" /> Regenerate
                </button>
                <div className="ml-auto flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-dim" aria-label="Colour legend" role="group">
                  <span className="text-bright font-mono">abc Letters</span>
                  <span className="text-accent font-mono">123 Digits</span>
                  <span className="text-dim font-mono font-bold">#$% Symbols</span>
                </div>
              </div>

              {/* Strength */}
              <div className="mt-4">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-semibold text-dim">Strength</span>
                  <span className="text-sm font-semibold text-bright" data-testid="strength-label">
                    {strength.label}
                  </span>
                </div>
                <div
                  role="meter"
                  aria-label="Password strength"
                  aria-valuemin={0}
                  aria-valuemax={5}
                  aria-valuenow={strength.segments}
                  aria-valuetext={`${strength.label}, ${Math.round(entropy)} bits of entropy`}
                  className="flex gap-1"
                >
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div
                      key={i}
                      className={`h-2 flex-1 rounded-full transition-colors ${i <= strength.segments ? METER_COLOR[strength.segments] : 'bg-border'}`}
                    />
                  ))}
                </div>
                <p className="mt-2 text-[11px] text-dim">{CRACK_TIME_ASSUMPTION}</p>
              </div>
            </SectionPanel>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <StatCard label="Length" value={value.length || '-'} valueClassName="font-mono text-base font-semibold" subtext="characters" />
              <StatCard
                label="Entropy"
                value={`${Math.round(entropy)} bits`}
                valueClassName="font-mono text-base font-semibold"
                icon={ShieldCheck}
              />
              <StatCard
                label="Time to crack"
                value={strength.crackTime}
                valueClassName="text-sm font-semibold"
                subtext="at 10B guesses/s"
              />
              <StatCard
                label={mode === 'password' ? 'Pool size' : 'Word list'}
                value={pool}
                valueClassName="font-mono text-base font-semibold"
                icon={KeyRound}
                subtext={mode === 'password' ? 'possible characters' : 'possible words'}
              />
            </div>

            {/* Batch */}
            <SectionPanel
              title="Batch generator"
              action={
                batch.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={async () => {
                        if (await copyText(batch.join('\n'), `Copied ${batch.length} ${noun}s to clipboard`)) {
                          setCopiedAll(true)
                          setTimeout(() => setCopiedAll(false), 2000)
                        }
                      }}
                      className={`${actionButton} !py-1 text-xs bg-muted/40 text-bright hover:bg-muted/60`}
                    >
                      {copiedAll ? <Check size={12} aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />} Copy all
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        downloadText(batch.join('\n') + '\n', `${noun}s.txt`)
                        setStatus(`Downloaded ${noun}s.txt`)
                      }}
                      className={`${actionButton} !py-1 text-xs bg-muted/40 text-bright hover:bg-muted/60`}
                    >
                      <Download size={12} aria-hidden="true" /> Download .txt
                    </button>
                    <button
                      type="button"
                      onClick={() => setBatch([])}
                      className={`${actionButton} !py-1 text-xs bg-muted/40 text-dim hover:text-bright`}
                    >
                      <Trash2 size={12} aria-hidden="true" /> Clear
                    </button>
                  </div>
                )
              }
            >
              <div className="flex flex-wrap items-center gap-2">
                <NumberInput
                  label="Batch size"
                  value={batchCount}
                  min={MIN_BATCH}
                  max={MAX_BATCH}
                  onCommit={setBatchCount}
                />
                <button type="button" onClick={runBatch} className="btn-primary">
                  <Dices size={14} aria-hidden="true" /> Generate {batchCount}
                </button>
                <span className="text-[11px] text-dim">
                  {MIN_BATCH} to {MAX_BATCH} using the current settings
                </span>
              </div>

              {batch.length > 0 ? (
                <div className="mt-3">
                  <p className="text-xs text-dim mb-1.5" data-testid="batch-count">
                    {batch.length} {batch.length === 1 ? noun : `${noun}s`}
                  </p>
                  <ul
                    aria-label={`Generated ${noun}s`}
                    className="max-h-72 overflow-y-auto rounded-lg bg-bg/60 divide-y divide-border/60"
                  >
                    {batch.map((item, i) => (
                      <li key={i} className="flex items-center justify-between gap-2 px-3 py-1.5">
                        <span className="min-w-0 break-all font-mono text-sm" data-testid="batch-item">
                          <ColoredText text={item} hidden={false} />
                        </span>
                        <CopyButton text={item} aria-label={`Copy ${noun} ${i + 1}`} />
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="mt-3 rounded-lg bg-bg/60 px-3 py-4 text-center text-xs text-dim">
                  Need several at once? Pick a size and generate a list you can copy or download.
                </p>
              )}
            </SectionPanel>
          </div>

          {/* Options */}
          <div className="min-w-0 lg:col-start-1 lg:row-start-1">
            <SectionPanel title={mode === 'password' ? 'Password options' : 'Passphrase options'}>
              {mode === 'password' ? (
                <div className="space-y-5">
                  <SliderField
                    label="Length"
                    unit="characters"
                    value={pw.length}
                    min={MIN_LENGTH}
                    max={MAX_LENGTH}
                    presets={LENGTH_PRESETS}
                    onChange={(n) => updatePw({ length: n })}
                  />
                  <div role="group" aria-label="Character types">
                    <span className="block text-xs font-semibold text-dim mb-2">Character types</span>
                    <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-2">
                      {typeOptions.map(({ key, label, hint }) => (
                        <Switch key={key} label={label} hint={hint} checked={pw[key]} onChange={(next) => toggleType(key, next)} />
                      ))}
                    </div>
                  </div>
                  <div role="group" aria-label="Extra options" className="grid gap-2">
                    <Switch
                      label="Exclude ambiguous characters"
                      hint="Removes I, l, 1, O, 0"
                      checked={pw.excludeAmbiguous}
                      onChange={(next) => updatePw({ excludeAmbiguous: next })}
                    />
                    <Switch
                      label="Require every selected type"
                      hint="At least one of each"
                      checked={pw.requireEach}
                      onChange={(next) => updatePw({ requireEach: next })}
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-5">
                  <SliderField
                    label="Words"
                    unit="words"
                    value={pp.words}
                    min={MIN_WORDS}
                    max={MAX_WORDS}
                    presets={[4, 5, 6, 8]}
                    onChange={(n) => setPp((prev) => ({ ...prev, words: n }))}
                  />
                  <div>
                    <label htmlFor="passphrase-separator" className="block text-xs font-semibold text-dim mb-2">
                      Separator
                    </label>
                    <select
                      id="passphrase-separator"
                      value={pp.separator}
                      onChange={(e) => setPp((prev) => ({ ...prev, separator: e.target.value }))}
                      className="input-base"
                    >
                      {SEPARATORS.map((s) => (
                        <option key={s.id} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div role="group" aria-label="Extra options" className="grid gap-2">
                    <Switch
                      label="Capitalize words"
                      hint="Correct-Horse-Battery"
                      checked={pp.capitalize}
                      onChange={(next) => setPp((prev) => ({ ...prev, capitalize: next }))}
                    />
                    <Switch
                      label="Add a number"
                      hint="Appends 0-99"
                      checked={pp.addNumber}
                      onChange={(next) => setPp((prev) => ({ ...prev, addNumber: next }))}
                    />
                  </div>
                  <p className="text-[11px] text-dim">
                    Words are drawn at random from a built-in list of {PASSPHRASE_WORDS.length} words, so each word adds
                    about {Math.log2(PASSPHRASE_WORDS.length).toFixed(1)} bits.
                  </p>
                </div>
              )}
            </SectionPanel>
          </div>
        </div>
      </div>
    </ToolLayout>
  )
}
