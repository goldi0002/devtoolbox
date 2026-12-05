import { useMemo, useState } from 'react'
import ToolLayout from '../../ToolLayout'
import CopyButton from '../../CopyButton'
import FileDropzone from '../../ui/FileDropzone'
import TextAreaField from '../../ui/TextAreaField'
import StatCard from '../../ui/StatCard'
import PipeToMenu from '../../ui/PipeToMenu'
import ErrorBanner from '../../ui/ErrorBanner'
import {
  MAX_FILE_BYTES,
  convertBase64,
  formatBytes,
  formatSizeChange,
  looksLikeBase64,
  type Base64Mode,
} from '../../../utils/base64Codec'
import { AlertCircle, ArrowLeftRight, CheckCircle2, Download, FileText, Lightbulb, Sparkles, WrapText, X } from 'lucide-react'

const MODES: ReadonlyArray<{ value: Base64Mode; label: string }> = [
  { value: 'encode', label: 'Encode' },
  { value: 'decode', label: 'Decode' },
]

const EXAMPLE_TEXT = 'Héllo, Wörld! 🚀 Ünïcode works.'
/** Output shown in the page is capped so that multi-megabyte results stay responsive; copy and download use everything. */
const DISPLAY_LIMIT = 100_000

interface PickedFile {
  name: string
  type: string
  bytes: Uint8Array
}

function downloadBlob(data: BlobPart, type: string, filename: string) {
  const url = URL.createObjectURL(new Blob([data], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

function readAsBytes(file: File): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer))
    reader.onerror = () => reject(reader.error ?? new Error('Could not read the file'))
    reader.readAsArrayBuffer(file)
  })
}

function readAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(reader.error ?? new Error('Could not read the file'))
    reader.readAsText(file)
  })
}

export default function Base64Tool() {
  const [mode, setMode] = useState<Base64Mode>('encode')
  const [input, setInput] = useState('')
  const [file, setFile] = useState<PickedFile | null>(null)
  const [urlSafe, setUrlSafe] = useState(false)
  const [padding, setPadding] = useState(true)
  const [dataUri, setDataUri] = useState(false)
  const [fileError, setFileError] = useState('')
  const [dragging, setDragging] = useState(false)
  const [wordWrap, setWordWrap] = useState(true)

  const result = useMemo(
    () =>
      convertBase64({
        mode,
        text: input,
        fileBytes: mode === 'encode' ? file?.bytes : undefined,
        options: { urlSafe, padding },
        dataUri,
        mime: file?.type,
      }),
    [mode, input, file, urlSafe, padding, dataUri],
  )

  const output = result.kind === 'ok' ? result.output : ''
  const error = result.kind === 'error' ? result.message : ''
  const binary = result.kind === 'ok' ? result.binary : undefined
  const showHint = mode === 'encode' && !file && looksLikeBase64(input)

  const changeMode = (next: Base64Mode) => {
    if (next === mode) return
    setMode(next)
    setFile(null)
    setFileError('')
  }

  const swap = () => {
    if (!output || binary) return
    const next: Base64Mode = mode === 'encode' ? 'decode' : 'encode'
    setInput(output)
    setFile(null)
    setFileError('')
    setMode(next)
  }

  const toggleUrlSafe = (checked: boolean) => {
    setUrlSafe(checked)
    // base64url is normally written without padding; the box can be ticked again.
    setPadding(!checked)
  }

  const loadFile = async (picked: File) => {
    setFileError('')
    if (picked.size > MAX_FILE_BYTES) {
      setFileError(
        `${picked.name} is ${formatBytes(picked.size)}. Files over ${formatBytes(MAX_FILE_BYTES)} are too large to convert comfortably in the browser. Try a smaller file.`,
      )
      return
    }
    try {
      if (mode === 'encode') {
        const bytes = await readAsBytes(picked)
        setFile({ name: picked.name, type: picked.type, bytes })
        setInput('')
      } else {
        setInput(await readAsText(picked))
      }
    } catch {
      setFileError(`Could not read ${picked.name}.`)
    }
  }

  const loadExample = () => {
    setFile(null)
    setFileError('')
    if (mode === 'encode') {
      setInput(EXAMPLE_TEXT)
    } else {
      setInput('SMOpbGxvLCBXw7ZybGQhIPCfmoAgw5xuw69jb2RlIHdvcmtzLg==')
    }
  }

  const clear = () => {
    setInput('')
    setFile(null)
    setFileError('')
  }

  const downloadResult = () => {
    if (result.kind !== 'ok') return
    if (binary) {
      downloadBlob(binary.bytes as BlobPart, binary.file.mime, `decoded.${binary.file.ext}`)
    } else {
      downloadBlob(output, 'text/plain;charset=utf-8', mode === 'encode' ? 'encoded.txt' : 'decoded.txt')
    }
  }

  const onDrop = (event: React.DragEvent) => {
    event.preventDefault()
    setDragging(false)
    const dropped = event.dataTransfer.files?.[0]
    if (dropped) void loadFile(dropped)
  }

  const hasFiles = (event: React.DragEvent) => Array.from(event.dataTransfer?.types ?? []).includes('Files')

  const shown = output.length > DISPLAY_LIMIT ? output.slice(0, DISPLAY_LIMIT) : output
  const truncated = output.length > DISPLAY_LIMIT
  const hasInput = Boolean(input) || Boolean(file)

  const checkboxClass =
    'flex items-center gap-2 text-xs text-dim hover:text-bright cursor-pointer px-2.5 py-1.5 rounded-lg bg-muted/40 focus-within:ring-2 focus-within:ring-accent'

  return (
    <ToolLayout
      title="Base64 Encoder / Decoder"
      description="Safely encode text or binary files to Base64, or decode Base64 back to original text with 100% browser privacy."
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
                onClick={() => changeMode(m.value)}
                className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  mode === m.value ? 'bg-accent text-accent-fg shadow-soft' : 'text-dim hover:text-bright'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div role="group" aria-label="Options" className="flex flex-wrap items-center gap-2">
            <label className={checkboxClass}>
              <input type="checkbox" checked={urlSafe} onChange={(e) => toggleUrlSafe(e.target.checked)} className="accent-accent" />
              URL-Safe Base64
            </label>
            {mode === 'encode' && (
              <>
                <label className={checkboxClass}>
                  <input type="checkbox" checked={padding} onChange={(e) => setPadding(e.target.checked)} className="accent-accent" />
                  Include padding (=)
                </label>
                <label className={checkboxClass}>
                  <input type="checkbox" checked={dataUri} onChange={(e) => setDataUri(e.target.checked)} className="accent-accent" />
                  Data URI Format
                </label>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
            <button type="button" onClick={loadExample} className="btn-ghost text-xs">
              <Sparkles size={13} aria-hidden="true" />
              Example
            </button>
            <FileDropzone
              variant="compact"
              label="Upload File"
              maxBytes={MAX_FILE_BYTES}
              tooLargeMessage={`That file is larger than ${formatBytes(MAX_FILE_BYTES)}. Try a smaller file.`}
              onFiles={(files) => void loadFile(files[0])}
              onError={setFileError}
              className="btn-ghost text-xs"
            />
            <button
              type="button"
              onClick={swap}
              disabled={!output || Boolean(binary)}
              title={binary ? 'Binary output cannot be moved into the text input' : 'Move the output to the input and flip the mode'}
              className="btn-ghost text-xs disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <ArrowLeftRight size={13} aria-hidden="true" />
              Swap
            </button>
            <button
              type="button"
              onClick={clear}
              disabled={!hasInput}
              className="btn-ghost text-xs disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              Clear
            </button>
          </div>
        </div>

        {fileError && (
          <div role="alert">
            <ErrorBanner message={fileError} />
          </div>
        )}

        {showHint && (
          <div
            role="status"
            className="flex flex-wrap items-center gap-3 rounded-xl bg-accent-soft px-3.5 py-2.5 text-sm text-bright"
          >
            <Lightbulb size={16} className="text-accent shrink-0" aria-hidden="true" />
            <span>This looks like Base64. Do you want to decode it instead?</span>
            <button
              type="button"
              onClick={() => changeMode('decode')}
              className="btn-ghost text-xs ml-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              Switch to Decode
            </button>
          </div>
        )}

        {/* Input / output */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          <div
            onDragOver={(e) => {
              if (!hasFiles(e)) return
              e.preventDefault()
              setDragging(true)
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false)
            }}
            onDrop={onDrop}
            className={`rounded-xl bg-surface shadow-soft p-4 transition-shadow ${dragging ? 'ring-2 ring-accent' : ''}`}
          >
            {file && mode === 'encode' ? (
              <div>
                <div className="text-xs font-medium text-dim mb-1.5">File to encode</div>
                <div className="flex items-center gap-3 rounded-lg border border-border bg-muted/30 px-3 py-4">
                  <FileText size={22} className="text-accent shrink-0" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-bright break-all">{file.name}</div>
                    <div className="text-xs text-dim">
                      {formatBytes(file.bytes.length)}
                      {file.type ? ` · ${file.type}` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFile(null)}
                    aria-label={`Remove ${file.name}`}
                    className="p-1.5 rounded text-dim hover:text-bright hover:bg-border/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                </div>
              </div>
            ) : (
              <TextAreaField
                label={mode === 'encode' ? 'Plain Text or File Content' : 'Base64 Encoded Input'}
                value={input}
                onChange={setInput}
                allowFileDrop={false}
                placeholder={
                  mode === 'encode'
                    ? 'Type or paste text to encode...'
                    : 'Paste Base64 payload (e.g. SGVsbG8sIFdvcmxkIQ==)...'
                }
                className="textarea-base h-56"
              />
            )}
            <p className="mt-2 text-[11px] text-dim">
              Drop a file anywhere on this panel to {mode === 'encode' ? 'encode it' : 'load its Base64 text'} (up to {formatBytes(MAX_FILE_BYTES)}). Nothing is uploaded.
            </p>
          </div>

          <div className="rounded-xl bg-surface shadow-soft overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-border/70">
              <div className="flex items-center gap-2">
                <span
                  className={`w-2 h-2 rounded-full ${error ? 'bg-rose-500' : output ? 'bg-emerald-500' : 'bg-muted'}`}
                  aria-hidden="true"
                />
                <h2 className="text-xs font-semibold text-dim">{mode === 'encode' ? 'Base64 Result' : 'Decoded Text Result'}</h2>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setWordWrap(!wordWrap)}
                  aria-pressed={wordWrap}
                  aria-label="Word wrap"
                  title={wordWrap ? 'Disable word wrap' : 'Enable word wrap'}
                  className={`p-1.5 rounded transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                    wordWrap ? 'bg-accent/20 text-accent' : 'text-dim hover:text-bright hover:bg-border/60'
                  }`}
                >
                  <WrapText size={14} aria-hidden="true" />
                </button>
                {output && !binary && <PipeToMenu text={output} exclude={['base64']} />}
                {output && (
                  <button
                    type="button"
                    onClick={downloadResult}
                    className="btn-ghost text-xs !px-2.5 !py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <Download size={13} aria-hidden="true" />
                    {binary ? 'Download file' : 'Download'}
                  </button>
                )}
                {output && !binary && <CopyButton text={output} />}
              </div>
            </div>
            <div className="p-4 min-h-[14rem] max-h-[28rem] overflow-auto font-mono text-xs leading-relaxed" data-testid="base64-output">
              {error ? (
                <div role="alert" className="flex items-start gap-2 text-rose-600 dark:text-rose-400 bg-rose-500/10 p-3 rounded-lg border border-rose-500/20">
                  <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                  <div>
                    <div className="font-semibold mb-1">Invalid Base64 payload</div>
                    <div className="break-words font-sans text-sm">{error}</div>
                  </div>
                </div>
              ) : output ? (
                <>
                  <pre className={`text-bright ${wordWrap ? 'whitespace-pre-wrap break-all' : 'whitespace-pre'}`}>{shown}</pre>
                  {truncated && (
                    <p className="mt-2 text-dim font-sans">
                      Showing the first {DISPLAY_LIMIT.toLocaleString('en-US')} of {output.length.toLocaleString('en-US')} characters. Copy or download for the full result.
                    </p>
                  )}
                </>
              ) : (
                <div className="flex h-44 flex-col items-center justify-center gap-2 text-center font-sans text-dim">
                  <Sparkles size={20} className="text-accent" aria-hidden="true" />
                  <p className="text-sm">
                    {mode === 'encode' ? 'Your Base64 result appears here as you type.' : 'The decoded text appears here as you type.'}
                  </p>
                  <button type="button" onClick={loadExample} className="text-xs text-accent underline underline-offset-2">
                    Try an example
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Status and stats */}
        <div aria-live="polite" className="space-y-3">
          {result.kind === 'ok' && (
            <>
              <div className="flex items-center gap-2 text-sm text-dim">
                <CheckCircle2 size={16} className="text-emerald-500" aria-hidden="true" />
                <span>
                  {mode === 'encode' ? 'Encoded' : 'Decoded'} {formatBytes(result.inBytes)} into {formatBytes(result.outBytes)}.
                </span>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <StatCard label="Input size" value={formatBytes(result.inBytes)} valueClassName="text-sm font-semibold" />
                <StatCard label="Output size" value={formatBytes(result.outBytes)} valueClassName="text-sm font-semibold" />
                <StatCard
                  label="Size change"
                  value={formatSizeChange(result.inBytes, result.outBytes)}
                  valueClassName="text-sm font-semibold"
                />
              </div>
            </>
          )}
        </div>
      </div>
    </ToolLayout>
  )
}
