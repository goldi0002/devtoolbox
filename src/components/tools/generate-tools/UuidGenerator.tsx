import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, CheckCircle2, Download, Fingerprint, RefreshCw, Search, Sparkles, Trash2 } from 'lucide-react'
import ToolLayout from '../../ToolLayout'
import CopyButton from '../../CopyButton'
import SectionPanel from '../../ui/SectionPanel'
import OutputPanel from '../../ui/OutputPanel'
import StatCard from '../../ui/StatCard'
import {
  DEFAULT_FORMAT,
  DEFAULT_UUID_COUNT,
  MAX_UUID_COUNT,
  clampUuidCount,
  formatUuid,
  formatUuidList,
  generateUuids,
  inspectUuid,
  type UuidFormat,
  type UuidSeparator,
  type UuidVersion,
  type UuidWrap,
} from '../../../utils/uuidTool'

const FOCUS = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-accent'
const SELECT = `input-base text-xs ${FOCUS}`
const BTN_SMALL = `inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-xs text-dim hover:text-bright ${FOCUS}`

const VERSIONS: ReadonlyArray<{ value: UuidVersion; label: string; hint: string; noun: string }> = [
  { value: 'v4', label: 'v4 Random', hint: 'Random (122 bits). The default for most uses.', noun: 'version 4' },
  { value: 'v7', label: 'v7 Time-ordered', hint: 'Starts with a Unix-ms timestamp, so IDs sort by creation time.', noun: 'version 7' },
  { value: 'nil', label: 'Nil', hint: 'All zeros. A placeholder for "no UUID".', noun: 'nil' },
  { value: 'max', label: 'Max', hint: 'All ones. Handy as an upper bound.', noun: 'max' },
]

const COUNT_PRESETS = [1, 5, 10, 50, 100, 1000]

const EXAMPLE_INSPECT: ReadonlyArray<{ label: string; value: string }> = [
  { label: 'v7 example', value: '018f3b5e-7c1a-7b3e-9a2d-4f6c8e1b0a57' },
  { label: 'v1 example', value: 'c232ab00-9414-11ec-b3c8-9f6bdeced846' },
]

function downloadText(text: string, filename: string) {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export default function UuidGenerator() {
  const [version, setVersion] = useState<UuidVersion>('v4')
  const [countText, setCountText] = useState(String(DEFAULT_UUID_COUNT))
  const [format, setFormat] = useState<UuidFormat>(DEFAULT_FORMAT)
  const [separator, setSeparator] = useState<UuidSeparator>('newline')
  // Raw lowercase hyphenated UUIDs. Empty until mounted so server HTML and the first client render match.
  const [uuids, setUuids] = useState<string[]>([])
  const [status, setStatus] = useState('')
  const [inspectInput, setInspectInput] = useState('')

  const countValue = clampUuidCount(Number(countText))

  const generate = useCallback(
    (v: UuidVersion, n: number) => {
      const next = generateUuids(v, n)
      setUuids(next)
      const noun = VERSIONS.find(x => x.value === v)?.noun ?? v
      setStatus(`Generated ${next.length} ${noun} ${next.length === 1 ? 'UUID' : 'UUIDs'}.`)
      setCountText(String(next.length))
    },
    [],
  )

  // First UUID after mount.
  useEffect(() => {
    generate('v4', DEFAULT_UUID_COUNT)
  }, [generate])

  // Ctrl/Cmd+Enter generates from anywhere on the page.
  const latest = useRef({ version, countValue })
  latest.current = { version, countValue }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault()
        generate(latest.current.version, latest.current.countValue)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [generate])

  const selectVersion = (v: UuidVersion) => {
    setVersion(v)
    generate(v, countValue)
  }

  const clear = () => {
    setUuids([])
    setStatus('Cleared. Press Generate to create new UUIDs.')
  }

  const first = uuids.length > 0 ? formatUuid(uuids[0], format) : ''
  const output = useMemo(() => formatUuidList(uuids, format, separator), [uuids, format, separator])
  const inspection = useMemo(() => inspectUuid(inspectInput), [inspectInput])
  const hasInspectInput = inspectInput.trim() !== ''
  const versionInfo = VERSIONS.find(x => x.value === version)

  const setWrap = (wrap: UuidWrap) => setFormat(f => ({ ...f, wrap }))

  return (
    <ToolLayout
      title="UUID Generator"
      description="Generate v4, v7, nil and max UUIDs in bulk, format them, and inspect any UUID, all in your browser"
      tag="generate"
    >
      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start">
        {/* Left: options */}
        <div className="min-w-0 space-y-4">
          <SectionPanel label="Options" dot="bg-accent">
            <div className="space-y-4">
              <div>
                <span id="uuid-version-label" className="mb-1.5 block text-xs text-dim">
                  Version
                </span>
                <div role="radiogroup" aria-labelledby="uuid-version-label" className="grid grid-cols-2 gap-1 rounded-lg bg-bg p-1">
                  {VERSIONS.map(v => (
                    <button
                      key={v.value}
                      type="button"
                      role="radio"
                      aria-checked={version === v.value}
                      onClick={() => selectVersion(v.value)}
                      className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${FOCUS} ${
                        version === v.value ? 'bg-accent text-accent-fg shadow-soft' : 'text-dim hover:text-bright'
                      }`}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
                <p className="mt-1.5 text-[11px] text-dim">{versionInfo?.hint}</p>
              </div>

              <div>
                <label htmlFor="uuid-count" className="mb-1.5 block text-xs text-dim">
                  How many (1 to {MAX_UUID_COUNT})
                </label>
                <input
                  id="uuid-count"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={MAX_UUID_COUNT}
                  value={countText}
                  onChange={e => setCountText(e.target.value)}
                  onBlur={() => setCountText(String(countValue))}
                  onKeyDown={e => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      generate(version, countValue)
                    }
                  }}
                  className={`input-base ${FOCUS}`}
                />
                <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Quick counts">
                  {COUNT_PRESETS.map(n => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => {
                        setCountText(String(n))
                        generate(version, n)
                      }}
                      aria-pressed={countValue === n}
                      className={`rounded-md border px-2 py-1 text-xs ${FOCUS} ${
                        countValue === n ? 'border-accent bg-accent/15 text-bright' : 'border-border text-dim hover:text-bright'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>

              <fieldset className="space-y-2.5 border-t border-border/70 pt-3">
                <legend className="sr-only">Format</legend>
                <div className="flex flex-wrap gap-x-5 gap-y-2">
                  <label className="flex items-center gap-2 text-xs text-bright">
                    <input
                      type="checkbox"
                      checked={format.uppercase}
                      onChange={e => setFormat(f => ({ ...f, uppercase: e.target.checked }))}
                      className={`h-4 w-4 ${FOCUS}`}
                    />
                    UPPERCASE
                  </label>
                  <label className="flex items-center gap-2 text-xs text-bright">
                    <input
                      type="checkbox"
                      checked={format.hyphens}
                      onChange={e => setFormat(f => ({ ...f, hyphens: e.target.checked }))}
                      className={`h-4 w-4 ${FOCUS}`}
                    />
                    Hyphens
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="uuid-wrap" className="mb-1 block text-xs text-dim">
                      Wrap each in
                    </label>
                    <select id="uuid-wrap" value={format.wrap} onChange={e => setWrap(e.target.value as UuidWrap)} className={SELECT}>
                      <option value="none">Nothing</option>
                      <option value="braces">{'Braces { }'}</option>
                      <option value="double">Double quotes</option>
                      <option value="single">Single quotes</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="uuid-sep" className="mb-1 block text-xs text-dim">
                      Output as
                    </label>
                    <select id="uuid-sep" value={separator} onChange={e => setSeparator(e.target.value as UuidSeparator)} className={SELECT}>
                      <option value="newline">One per line</option>
                      <option value="comma">Comma separated</option>
                      <option value="space">Space separated</option>
                      <option value="json">JSON array</option>
                    </select>
                  </div>
                </div>
              </fieldset>

              <div>
                <button type="button" aria-label="Generate" aria-keyshortcuts="Control+Enter" onClick={() => generate(version, countValue)} className={`btn-primary w-full ${FOCUS}`}>
                  <RefreshCw size={14} aria-hidden="true" />
                  Generate
                  <kbd className="ml-1 hidden rounded border border-accent-fg/40 px-1.5 py-0.5 font-mono text-[10px] font-normal sm:inline">Ctrl+Enter</kbd>
                </button>
              </div>
            </div>
          </SectionPanel>
        </div>

        {/* Right: results */}
        <div className="min-w-0 space-y-4">
          <div aria-live="polite" role="status" data-testid="uuid-status" className="min-h-[1.25rem] text-xs text-dim">
            {status}
          </div>

          {uuids.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border px-4 py-10 text-center">
              <Fingerprint size={24} className="mx-auto mb-2 text-accent" aria-hidden="true" />
              <p className="text-xs text-dim">No UUIDs yet. Pick a version and press Generate.</p>
              <button type="button" onClick={() => generate(version, countValue)} className={`mt-3 ${BTN_SMALL}`}>
                <Sparkles size={12} aria-hidden="true" />
                Generate {countValue} {countValue === 1 ? 'UUID' : 'UUIDs'}
              </button>
            </div>
          ) : (
            <>
              <SectionPanel label={uuids.length > 1 ? 'First UUID' : 'Your UUID'} dot="bg-emerald-500" copyText={first}>
                <p data-testid="uuid-primary" className="break-all font-mono text-base leading-snug text-bright sm:text-xl">
                  {first}
                </p>
              </SectionPanel>

              <div className="grid grid-cols-3 gap-2">
                <StatCard label="Count" value={<span className="font-mono text-sm" data-testid="uuid-stat-count">{uuids.length}</span>} />
                <StatCard label="Characters" value={<span className="font-mono text-sm">{output.length.toLocaleString('en-US')}</span>} />
                <StatCard label="Type" value={<span className="text-sm">{versionInfo?.label.split(' ')[0]}</span>} />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <CopyButton text={output} size="md" label={`Copy all (${uuids.length})`} aria-label={`Copy all ${uuids.length} UUIDs`} />
                <button type="button" onClick={() => downloadText(output + '\n', 'uuids.txt')} className={BTN_SMALL}>
                  <Download size={12} aria-hidden="true" />
                  Download .txt
                </button>
                <button type="button" onClick={clear} className={BTN_SMALL}>
                  <Trash2 size={12} aria-hidden="true" />
                  Clear
                </button>
              </div>

              <OutputPanel
                label={uuids.length === 1 ? 'Output' : `All ${uuids.length} UUIDs`}
                value={output}
                language={separator === 'json' ? 'json' : 'text'}
                heightClass="min-h-[80px] max-h-[360px]"
              />
            </>
          )}
        </div>
      </div>

      <div className="mt-4">
        <SectionPanel label="Inspect a UUID" dot="bg-accent" copyText={inspection.valid ? inspection.canonical : ''}>
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="min-w-0">
              <label htmlFor="uuid-inspect" className="mb-1.5 block text-xs text-dim">
                UUID to inspect
              </label>
              <input
                id="uuid-inspect"
                type="text"
                value={inspectInput}
                onChange={e => setInspectInput(e.target.value)}
                placeholder="xxxxxxxx-xxxx-Mxxx-Nxxx-xxxxxxxxxxxx"
                spellCheck={false}
                autoComplete="off"
                aria-invalid={hasInspectInput && !inspection.valid ? true : undefined}
                aria-describedby="uuid-inspect-result"
                className={`input-base ${FOCUS}`}
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {uuids.length > 0 && (
                  <button type="button" onClick={() => setInspectInput(uuids[0])} className={BTN_SMALL}>
                    <Search size={12} aria-hidden="true" />
                    Use first generated
                  </button>
                )}
                {EXAMPLE_INSPECT.map(ex => (
                  <button key={ex.label} type="button" onClick={() => setInspectInput(ex.value)} className={BTN_SMALL}>
                    <Sparkles size={12} aria-hidden="true" />
                    {ex.label}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[11px] text-dim">Accepts hyphenated, plain 32-digit hex, {'{braced}'}, quoted, or urn:uuid: forms.</p>
            </div>

            <div id="uuid-inspect-result" aria-live="polite" className="min-w-0">
              {!hasInspectInput ? (
                <div className="rounded-lg border border-dashed border-border px-3 py-4 text-xs text-dim">
                  Paste a UUID, or try an example, to see its version, variant and embedded time.
                </div>
              ) : !inspection.valid ? (
                <div role="alert" className="flex items-start gap-2 rounded-lg border border-rose-500/50 bg-rose-500/10 px-3 py-2.5 text-xs text-bright">
                  <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="font-medium">Invalid UUID</p>
                    <p className="mt-0.5 text-dim">{inspection.error}</p>
                  </div>
                </div>
              ) : (
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/50 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-bright">
                    <CheckCircle2 size={13} aria-hidden="true" />
                    Valid UUID
                  </span>
                  <dl className="mt-2 divide-y divide-border/70 text-xs" data-testid="uuid-inspect">
                    {[
                      ['Canonical', inspection.canonical],
                      ['Version', inspection.versionLabel],
                      ['Variant', inspection.variantLabel],
                      ['Timestamp', inspection.isoDate ?? 'None embedded'],
                    ].map(([k, v]) => (
                      <div key={k} className="grid grid-cols-[6rem_1fr] gap-x-3 py-1.5">
                        <dt className="text-dim">{k}</dt>
                        <dd className="min-w-0 break-words font-mono text-bright">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}
            </div>
          </div>
        </SectionPanel>
      </div>
    </ToolLayout>
  )
}
