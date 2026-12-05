import { useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, CheckCircle2, Clock, FileText, Hash, Sparkles, Type, XCircle } from 'lucide-react'
import ToolLayout from '../../ToolLayout'
import SectionPanel from '../../ui/SectionPanel'
import FileDropzone from '../../ui/FileDropzone'
import StatCard from '../../ui/StatCard'
import CopyButton from '../../CopyButton'
import { useHashData } from '../../../hooks/useHashData'
import { getErrorMessage } from '../../../utils/errors'
import {
  DIGEST_FORMATS,
  HASH_ALGORITHMS,
  MAX_FILE_BYTES,
  MAX_FILE_MESSAGE,
  compareExpected,
  digestAll,
  digestsToText,
  formatBytes,
  formatDigest,
  formatDuration,
  type DigestFormat,
  type DigestMap,
} from '../../../utils/hashing'

type Mode = 'text' | 'file'
interface HashResult {
  digests: DigestMap
  bytes: number
  ms: number
  name?: string
}

const EXAMPLE = 'hello'
const FOCUS = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-accent'
const CHIP = 'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium text-bright'

function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: ReadonlyArray<{ value: T; label: string; icon?: React.ReactNode }>
  value: T
  onChange: (v: T) => void
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-lg border border-border bg-bg p-0.5">
      {options.map(o => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium ${FOCUS} ${
            value === o.value ? 'bg-accent text-white' : 'text-dim hover:text-bright'
          }`}
        >
          {o.icon}
          {o.label}
        </button>
      ))}
    </div>
  )
}

export default function HashGenerator() {
  const [mode, setMode] = useState<Mode>('text')
  const [text, setText] = useState('')
  const [format, setFormat] = useState<DigestFormat>('hex')
  const [expected, setExpected] = useState('')
  const [textResult, setTextResult] = useState<HashResult | null>(null)
  const [fileResult, setFileResult] = useState<HashResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const fileRun = useRef(0)

  // Shared links from the "Pipe to..." menu arrive as a plain string.
  useHashData<unknown>(value => {
    if (typeof value === 'string') setText(value)
    else if (value && typeof (value as { input?: unknown }).input === 'string') setText((value as { input: string }).input)
  })

  // Live hashing with a short debounce. Web Crypto only runs here, never during render.
  useEffect(() => {
    if (!text) {
      setTextResult(null)
      setError(e => (mode === 'text' ? '' : e))
      return
    }
    let cancelled = false
    const id = window.setTimeout(() => {
      const bytes = new TextEncoder().encode(text)
      const start = performance.now()
      setBusy(true)
      digestAll(bytes)
        .then(digests => {
          if (cancelled) return
          setTextResult({ digests, bytes: bytes.length, ms: performance.now() - start })
          setError('')
        })
        .catch(e => {
          if (cancelled) return
          setTextResult(null)
          setError(getErrorMessage(e, 'Failed to hash input'))
        })
        .finally(() => {
          if (!cancelled) setBusy(false)
        })
    }, 150)
    return () => {
      cancelled = true
      window.clearTimeout(id)
    }
  }, [text, mode])

  const hashFile = async (file: File) => {
    const run = ++fileRun.current
    setBusy(true)
    setError('')
    setFileResult(null)
    try {
      const buffer = await file.arrayBuffer()
      const start = performance.now()
      const digests = await digestAll(buffer)
      if (run === fileRun.current) setFileResult({ digests, bytes: file.size, ms: performance.now() - start, name: file.name })
    } catch (e) {
      if (run === fileRun.current) setError(getErrorMessage(e, `Failed to hash ${file.name}`))
    } finally {
      if (run === fileRun.current) setBusy(false)
    }
  }

  const switchMode = (m: Mode) => {
    setMode(m)
    setError('')
    setBusy(false)
  }

  const result = mode === 'text' ? textResult : fileResult
  const comparison = useMemo(() => compareExpected(expected, result?.digests ?? null), [expected, result])
  const matched = comparison.status === 'match' ? comparison.algorithm : null

  const status = error
    ? 'Hashing failed.'
    : busy
      ? 'Computing hashes…'
      : result
        ? `Computed ${HASH_ALGORITHMS.length} digests for ${result.name ?? 'your text'} (${formatBytes(result.bytes)}) in ${formatDuration(result.ms)}.`
        : mode === 'text'
          ? 'Waiting for input.'
          : 'Waiting for a file.'

  const loadExample = () => {
    setMode('text')
    setText(EXAMPLE)
  }

  return (
    <ToolLayout
      title="SHA-256 Hash Generator"
      description="Hash text or files with SHA-1, SHA-256, SHA-384 and SHA-512 at once, and check them against an expected checksum. Runs entirely in your browser."
      tag="crypto"
    >
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        {/* Left: input and compare */}
        <div className="min-w-0 space-y-4">
          <SectionPanel
            label="Input"
            dot="bg-accent"
            action={
              <div className="flex items-center gap-2">
                <Segmented<Mode>
                  label="Input type"
                  value={mode}
                  onChange={switchMode}
                  options={[
                    { value: 'text', label: 'Text', icon: <Type size={12} aria-hidden="true" /> },
                    { value: 'file', label: 'File', icon: <FileText size={12} aria-hidden="true" /> },
                  ]}
                />
              </div>
            }
          >
            {mode === 'text' ? (
              <>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label htmlFor="hash-input" className="text-xs text-dim">
                    Text to hash
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={loadExample}
                      className={`inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs text-dim hover:text-bright ${FOCUS}`}
                    >
                      <Sparkles size={12} aria-hidden="true" />
                      Load example
                    </button>
                    {text && (
                      <button
                        type="button"
                        onClick={() => setText('')}
                        className={`rounded-md border border-border px-2 py-1 text-xs text-dim hover:text-bright ${FOCUS}`}
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>
                <textarea
                  id="hash-input"
                  value={text}
                  onChange={e => setText(e.target.value)}
                  className="textarea-base h-40"
                  placeholder="Type or paste text. Digests update as you type."
                  spellCheck={false}
                  autoComplete="off"
                />
              </>
            ) : (
              <FileDropzone
                label="File to hash"
                maxBytes={MAX_FILE_BYTES}
                tooLargeMessage={MAX_FILE_MESSAGE}
                onFiles={files => void hashFile(files[0])}
                onError={message => {
                  setError(message)
                  setFileResult(null)
                }}
                selectedName={fileResult?.name ?? null}
                hint="Up to 256 MB. The file is read in memory and never uploaded."
              />
            )}
            {error && (
              <div role="alert" className="mt-3 flex items-start gap-2 rounded-lg border border-rose-500/50 bg-rose-500/10 px-3 py-2.5 text-xs text-bright">
                <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
                <p className="min-w-0 break-words">{error}</p>
              </div>
            )}
          </SectionPanel>

          <SectionPanel label="Compare with expected hash" dot={matched ? 'bg-emerald-500' : comparison.status === 'mismatch' ? 'bg-rose-500' : 'bg-dim'}>
            <label htmlFor="hash-expected" className="mb-1.5 block text-xs text-dim">
              Expected hash
            </label>
            <input
              id="hash-expected"
              type="text"
              value={expected}
              onChange={e => setExpected(e.target.value)}
              placeholder="Paste a checksum (hex or Base64)"
              className="w-full rounded-lg border border-border bg-bg px-3 py-2 font-mono text-xs text-bright placeholder:text-dim focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              spellCheck={false}
              autoComplete="off"
            />
            <div aria-live="polite" data-testid="hash-compare" className="mt-3 flex flex-wrap items-center gap-2 text-xs text-dim">
              {comparison.status === 'empty' && <span>Paste a checksum to see whether it matches any digest. Case and a leading sha256: are ignored.</span>}
              {comparison.status === 'match' && (
                <>
                  <span className={`${CHIP} border-emerald-500/50 bg-emerald-500/10`}>
                    <CheckCircle2 size={13} aria-hidden="true" />
                    Match
                  </span>
                  <span>Equals the {comparison.algorithm} digest.</span>
                </>
              )}
              {comparison.status === 'mismatch' && (
                <>
                  <span className={`${CHIP} border-rose-500/50 bg-rose-500/10`}>
                    <XCircle size={13} aria-hidden="true" />
                    Mismatch
                  </span>
                  <span className="min-w-0 break-words">{comparison.message}</span>
                </>
              )}
            </div>
          </SectionPanel>
        </div>

        {/* Right: results */}
        <div className="min-w-0 space-y-4">
          <SectionPanel
            label="Digests"
            dot="bg-accent"
            extra={
              <Segmented<DigestFormat>
                label="Output format"
                value={format}
                onChange={setFormat}
                options={DIGEST_FORMATS}
              />
            }
            action={
              <CopyButton
                text={result ? digestsToText(result.digests, format) : ''}
                disabled={!result}
                label="Copy all"
                aria-label="Copy all digests"
              />
            }
          >
            <p aria-live="polite" data-testid="hash-status" className="mb-3 flex items-center gap-1.5 text-xs text-dim">
              <Clock size={12} className="shrink-0" aria-hidden="true" />
              <span className="min-w-0 break-words">{status}</span>
            </p>

            {result ? (
              <>
                <div className="mb-3 grid grid-cols-3 gap-2 text-xs">
                  <StatCard label="Input size" value={formatBytes(result.bytes)} valueClassName="font-mono text-sm" />
                  <StatCard label="Time" value={formatDuration(result.ms)} valueClassName="font-mono text-sm" />
                  <StatCard label="Digests" value={HASH_ALGORITHMS.length} valueClassName="font-mono text-sm" />
                </div>
                <ul className="space-y-2">
                  {HASH_ALGORITHMS.map(a => {
                    const value = formatDigest(result.digests[a.id], format)
                    const isMatch = matched === a.id
                    return (
                      <li
                        key={a.id}
                        data-testid={`digest-${a.id}`}
                        className={`rounded-lg border px-3 py-2 ${isMatch ? 'border-emerald-500/60 bg-emerald-500/10' : 'border-border bg-bg'}`}
                      >
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="font-semibold text-bright">{a.label}</span>
                            <span className="text-dim">{a.bits} bit</span>
                            {isMatch && (
                              <span className="inline-flex items-center gap-1 text-bright">
                                <CheckCircle2 size={12} aria-hidden="true" />
                                matches
                              </span>
                            )}
                          </div>
                          <CopyButton text={value} aria-label={`Copy ${a.label} hash`} />
                        </div>
                        <code className="block break-all font-mono text-xs leading-relaxed text-bright">{value}</code>
                      </li>
                    )
                  })}
                </ul>
              </>
            ) : (
              <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border px-4 py-10 text-center text-xs text-dim">
                <Hash size={22} className="text-accent" aria-hidden="true" />
                <p className="max-w-xs">
                  {mode === 'text'
                    ? 'Type or paste text to see its SHA-1, SHA-256, SHA-384 and SHA-512 digests, or switch to File to hash a download.'
                    : 'Choose a file to see its SHA-1, SHA-256, SHA-384 and SHA-512 digests.'}
                </p>
                <button
                  type="button"
                  onClick={loadExample}
                  className={`inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-xs text-bright hover:bg-surface ${FOCUS}`}
                >
                  <Sparkles size={12} aria-hidden="true" />
                  Hash an example
                </button>
              </div>
            )}
          </SectionPanel>
          <p className="text-[11px] text-dim">SHA-1 is kept for legacy checksums only. Plain SHA hashes are not suitable for storing passwords.</p>
        </div>
      </div>
    </ToolLayout>
  )
}
