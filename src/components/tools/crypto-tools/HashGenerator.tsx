import { useEffect, useMemo, useState } from 'react'
import { CheckCircle2, XCircle, Trash2 } from 'lucide-react'
import ToolLayout from '../../ToolLayout'
import CopyButton from '../../CopyButton'
import FileDropzone from '../../ui/FileDropzone'
import ErrorBanner from '../../ui/ErrorBanner'
import {
  computeAllHashes,
  computeTextHashes,
  findMatchingAlgorithm,
  formatDigest,
  formatFileSize,
  type DigestFormat,
  type HashResult,
} from '../../../utils/hashGenerator'

type InputMode = 'text' | 'file'

export default function HashGenerator() {
  const [mode, setMode] = useState<InputMode>('text')
  const [text, setText] = useState('hello world')
  const [fileInfo, setFileInfo] = useState<{ name: string; size: number } | null>(null)
  const [format, setFormat] = useState<DigestFormat>('hex')
  const [expected, setExpected] = useState('')
  const [results, setResults] = useState<HashResult[]>([])
  const [error, setError] = useState<string | null>(null)
  const [hashing, setHashing] = useState(false)

  useEffect(() => {
    if (mode !== 'text') return
    let cancelled = false
    setError(null)
    computeTextHashes(text)
      .then(hashes => {
        if (!cancelled) setResults(hashes)
      })
      .catch(err => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to compute hashes.')
      })
    return () => {
      cancelled = true
    }
  }, [mode, text])

  const handleFile = async (files: File[]) => {
    const file = files[0]
    if (!file) return
    setError(null)
    setHashing(true)
    setFileInfo({ name: file.name, size: file.size })
    try {
      const buffer = await file.arrayBuffer()
      const hashes = await computeAllHashes(buffer)
      setResults(hashes)
    } catch (err) {
      setResults([])
      setError(err instanceof Error ? err.message : 'Unable to hash the selected file.')
    } finally {
      setHashing(false)
    }
  }

  const matchedAlgo = useMemo(
    () => (expected.trim() ? findMatchingAlgorithm(results, expected) : null),
    [expected, results],
  )

  const copyAllText = useMemo(
    () => results.map(r => `${r.algorithm}: ${formatDigest(r.bytes, format)}`).join('\n'),
    [results, format],
  )

  return (
    <ToolLayout
      title="Multi-Hash & Checksum Generator"
      description="Compute SHA-1, SHA-256, SHA-384, and SHA-512 hashes simultaneously for text or local files using the native Web Crypto API."
      tag="crypto"
    >
      <div className="space-y-5">
        {/* Mode + Output format bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex gap-0.5 rounded-lg bg-border/50 p-0.5" role="tablist" aria-label="Input source">
            {([
              ['text', 'Text input'],
              ['file', 'Local file'],
            ] as const).map(([m, label]) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                onClick={() => {
                  setMode(m)
                  setError(null)
                  if (m === 'file' && !fileInfo) setResults([])
                }}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  mode === m ? 'bg-surface text-bright shadow-soft' : 'text-dim hover:text-bright'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="inline-flex gap-0.5 rounded-lg bg-border/50 p-0.5" role="group" aria-label="Digest format">
            {([
              ['hex', 'hex'],
              ['HEX', 'HEX'],
              ['base64', 'Base64'],
            ] as const).map(([fmt, label]) => (
              <button
                key={fmt}
                type="button"
                aria-pressed={format === fmt}
                onClick={() => setFormat(fmt)}
                className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  format === fmt ? 'bg-surface text-bright shadow-soft' : 'text-dim hover:text-bright'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Input */}
        {mode === 'text' ? (
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="hash-text-input" className="text-xs text-dim">
                Text to hash (UTF-8)
              </label>
              <span className="text-[11px] font-mono text-subtle tabular-nums">
                {new TextEncoder().encode(text).length} bytes
              </span>
            </div>
            <textarea
              id="hash-text-input"
              rows={4}
              value={text}
              onChange={e => setText(e.target.value)}
              placeholder="Paste or type text to generate hashes..."
              spellCheck={false}
              className="textarea-base min-h-[112px] resize-y"
            />
          </div>
        ) : (
          <div className="space-y-2">
            <FileDropzone
              onFiles={handleFile}
              onError={msg => setError(msg)}
              label="Drop a file to compute checksums locally"
              description="Files are hashed in browser memory and never uploaded"
              selectedName={fileInfo?.name ?? null}
              accept="*/*"
            />
            {fileInfo && (
              <div className="flex items-center justify-between rounded-lg bg-surface px-3 py-2 text-xs shadow-soft">
                <span className="truncate font-mono text-bright">
                  {fileInfo.name}{' '}
                  <span className="text-subtle">({formatFileSize(fileInfo.size)})</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setFileInfo(null)
                    setResults([])
                  }}
                  className="inline-flex items-center gap-1 text-xs text-dim hover:text-bright"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear
                </button>
              </div>
            )}
          </div>
        )}

        {error && <ErrorBanner message={error} />}

        {/* Checksum verification */}
        <div>
          <label htmlFor="hash-expected" className="mb-1.5 block text-xs text-dim">
            Verify against expected checksum (optional)
          </label>
          <input
            id="hash-expected"
            type="text"
            value={expected}
            onChange={e => setExpected(e.target.value)}
            placeholder="Paste a SHA-1, SHA-256, SHA-384, or SHA-512 digest (hex or Base64)..."
            spellCheck={false}
            className="input-base"
          />
          {expected.trim() && results.length > 0 && (
            <div
              role="status"
              className={`mt-2 inline-flex items-center gap-1.5 text-xs font-medium ${
                matchedAlgo ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {matchedAlgo ? (
                <>
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Matches {matchedAlgo}</span>
                </>
              ) : (
                <>
                  <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Does not match any computed digest</span>
                </>
              )}
            </div>
          )}
        </div>

        {/* Results */}
        <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-soft">
          <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
            <span className="text-xs font-semibold text-dim">
              {hashing ? 'Computing digests…' : 'Computed digests'}
            </span>
            {results.length > 0 && <CopyButton text={copyAllText} size="sm" label="Copy all" />}
          </div>

          {results.length === 0 ? (
            <p className="px-4 py-8 text-center text-xs text-subtle">
              {mode === 'file' ? 'Select a file above to calculate its SHA digests.' : 'Enter text above to calculate digests.'}
            </p>
          ) : (
            <div className="divide-y divide-border">
              {results.map(item => {
                const value = formatDigest(item.bytes, format)
                const isMatch = matchedAlgo === item.algorithm
                return (
                  <div
                    key={item.algorithm}
                    className={`flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${
                      isMatch ? 'bg-emerald-500/10' : ''
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="mb-1 flex items-center gap-2">
                        <span className="text-xs font-semibold text-bright">{item.algorithm}</span>
                        <span className="text-[11px] text-subtle tabular-nums">{item.bits}-bit</span>
                        {isMatch && (
                          <span className="text-[11px] font-medium text-emerald-400">Match</span>
                        )}
                      </div>
                      <code className="block break-all font-mono text-xs text-dim select-all">
                        {value}
                      </code>
                    </div>
                    <div className="shrink-0">
                      <CopyButton text={value} size="sm" />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </ToolLayout>
  )
}
