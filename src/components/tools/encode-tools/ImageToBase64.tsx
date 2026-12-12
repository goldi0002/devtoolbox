import { useEffect, useMemo, useRef, useState } from 'react'
import ToolLayout from '../../ToolLayout'
import CopyButton from '../../CopyButton'
import ErrorBanner from '../../ui/ErrorBanner'
import FileDropzone from '../../ui/FileDropzone'
import SectionPanel from '../../ui/SectionPanel'
import StatCard from '../../ui/StatCard'
import TextAreaField from '../../ui/TextAreaField'
import { formatBytes } from '../../../utils/imageCompress'
import {
  LARGE_FILE_THRESHOLD_BYTES,
  MAX_ENCODE_BYTES,
  base64FromDataUrl,
  base64Overhead,
  buildDataUri,
  cssBackgroundImage,
  decodeBase64ToBytes,
  decodedLength,
  extensionForMime,
  htmlImgTag,
  isImageMime,
  isLargeFile,
  markdownImage,
  normalizeMime,
  parseBase64OrDataUri,
} from '../../../utils/dataUri'

type Mode = 'encode' | 'decode'
type Format = 'dataUri' | 'base64' | 'css' | 'html' | 'markdown'

interface Encoded {
  name: string
  mime: string
  originalSize: number
  base64: string
  dataUri: string
}

const MODES: ReadonlyArray<{ value: Mode; label: string }> = [
  { value: 'encode', label: 'Encode file' },
  { value: 'decode', label: 'Decode Data URI' },
]

const FORMATS: ReadonlyArray<{ value: Format; label: string }> = [
  { value: 'dataUri', label: 'Data URI' },
  { value: 'base64', label: 'Raw Base64' },
  { value: 'css', label: 'CSS background-image' },
  { value: 'html', label: 'HTML img tag' },
  { value: 'markdown', label: 'Markdown' },
]

const FORMAT_LABELS: Record<Format, string> = {
  dataUri: 'Data URI',
  base64: 'Raw Base64',
  css: 'CSS background-image',
  html: 'HTML img tag',
  markdown: 'Markdown image',
}

const PLACEHOLDER_URI = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='

function formatText(format: Format, e: Encoded): string {
  switch (format) {
    case 'base64':
      return e.base64
    case 'css':
      return cssBackgroundImage(e.dataUri)
    case 'html':
      return htmlImgTag(e.dataUri, e.name)
    case 'markdown':
      return markdownImage(e.dataUri, e.name)
    default:
      return e.dataUri
  }
}

function downloadBytes(base64: string, mime: string, fileName: string) {
  const bytes = decodeBase64ToBytes(base64)
  if (!bytes) return
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: mime }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: ReadonlyArray<{ value: T; label: string }>
  value: T
  onChange: (value: T) => void
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map(option => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={`${value === option.value ? 'btn-primary' : 'btn-ghost'} !px-3 !py-1.5 text-xs !transition-none`}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

export default function ImageToBase64() {
  const [mode, setMode] = useState<Mode>('encode')
  const [format, setFormat] = useState<Format>('dataUri')

  // Encode mode state
  const [encoded, setEncoded] = useState<Encoded | null>(null)
  const [readError, setReadError] = useState('')
  const [reading, setReading] = useState(false)
  const [dims, setDims] = useState<{ uri: string; w: number; h: number } | null>(null)
  const [brokenEncoded, setBrokenEncoded] = useState('')
  const readToken = useRef(0)

  // Decode mode state
  const [uriInput, setUriInput] = useState('')
  const [brokenPreview, setBrokenPreview] = useState('')
  const parsed = useMemo(() => parseBase64OrDataUri(uriInput), [uriInput])

  function readFile(file: File | undefined) {
    const token = ++readToken.current
    setEncoded(null)
    setReadError('')
    setDims(null)
    setBrokenEncoded('')
    if (!file) return
    if (file.size > MAX_ENCODE_BYTES) {
      setReadError(`This file is ${formatBytes(file.size)}. The limit is ${formatBytes(MAX_ENCODE_BYTES)}; larger files make unusable Base64 text.`)
      setReading(false)
      return
    }

    const reader = new FileReader()
    setReading(true)
    reader.onload = () => {
      if (token !== readToken.current) return
      const base64 = base64FromDataUrl(String(reader.result ?? ''))
      setEncoded({
        name: file.name || 'pasted-image',
        mime: normalizeMime(file.type),
        originalSize: file.size,
        base64,
        dataUri: buildDataUri(file.type, base64),
      })
      setReading(false)
    }
    reader.onerror = () => {
      if (token !== readToken.current) return
      setReadError('Could not read this file. Try picking it again.')
      setReading(false)
    }
    reader.readAsDataURL(file)
  }

  const readFileRef = useRef(readFile)
  readFileRef.current = readFile

  // Paste an image (or file) from the clipboard while in encode mode.
  useEffect(() => {
    if (mode !== 'encode') return
    const onPaste = (event: ClipboardEvent) => {
      const file = Array.from(event.clipboardData?.files ?? [])[0]
      if (!file) return
      event.preventDefault()
      readFileRef.current(file)
    }
    document.addEventListener('paste', onPaste)
    return () => document.removeEventListener('paste', onPaste)
  }, [mode])

  const decodedName = parsed.ok ? `decoded.${extensionForMime(parsed.mime)}` : ''
  const isImage = encoded ? isImageMime(encoded.mime) : false
  const overhead = encoded ? base64Overhead(encoded.originalSize, encoded.base64.length) : null
  const outputText = encoded ? formatText(format, encoded) : ''
  const sizeLabel = encoded ? `${formatBytes(encoded.originalSize)} → ${formatBytes(encoded.base64.length)}` : ''
  const dimsLabel = encoded && dims && dims.uri === encoded.dataUri ? `${dims.w} × ${dims.h} px` : null

  return (
    <ToolLayout
      title="Image to Base64 / Data URI"
      description="Turn an image or any small file into a Base64 string, Data URI, CSS, HTML or Markdown snippet, and back"
      tag="encode"
    >
      <div className="space-y-5">
        <Segmented label="Direction" options={MODES} value={mode} onChange={setMode} />

        {mode === 'encode' ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
            <div className="space-y-4 min-w-0">
              <FileDropzone
                label="File to encode"
                maxBytes={MAX_ENCODE_BYTES}
                onFiles={files => readFile(files[0])}
                onError={message => {
                  readToken.current++
                  setEncoded(null)
                  setReading(false)
                  setReadError(message)
                }}
                description="Click, press Enter, drop a file, or paste an image (Ctrl/Cmd+V). Nothing is uploaded."
                hint={`Any file up to ${formatBytes(MAX_ENCODE_BYTES)}. Images get a preview.`}
              />

              <p role="status" aria-live="polite" className="text-xs font-mono text-dim empty:hidden">
                {reading ? 'Reading file…' : ''}
              </p>
              {readError && <ErrorBanner message={readError} />}

              {encoded && (
                <>
                  <SectionPanel label="Preview">
                    {isImage && brokenEncoded !== encoded.dataUri ? (
                      <div className="flex justify-center rounded-lg border border-border bg-bg p-3">
                        <img
                          src={encoded.dataUri}
                          alt={`Preview of ${encoded.name}`}
                          data-testid="encode-preview"
                          onLoad={event =>
                            setDims({ uri: encoded.dataUri, w: event.currentTarget.naturalWidth, h: event.currentTarget.naturalHeight })
                          }
                          onError={() => setBrokenEncoded(encoded.dataUri)}
                          className="max-h-64 max-w-full object-contain"
                        />
                      </div>
                    ) : (
                      <p className="text-xs font-mono text-dim">
                        {isImage
                          ? 'The browser could not render this image. The Base64 below is still the exact file content.'
                          : `No preview: ${encoded.mime} is not an image. The Base64 below is still the exact file content.`}
                      </p>
                    )}
                    <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-mono text-dim" aria-label="File details" role="group">
                      <span className="rounded border border-border px-2 py-0.5 max-w-full truncate">{encoded.name}</span>
                      <span className="rounded border border-border px-2 py-0.5">{encoded.mime}</span>
                      {dimsLabel && <span className="rounded border border-border px-2 py-0.5">{dimsLabel}</span>}
                      <span className="rounded border border-border px-2 py-0.5">{formatBytes(encoded.originalSize)}</span>
                    </div>
                  </SectionPanel>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono">
                    <StatCard label="Original size" value={formatBytes(encoded.originalSize)} />
                    <StatCard label="Base64 size" value={formatBytes(encoded.base64.length)} />
                    <StatCard
                      label="Overhead"
                      value={overhead ? `+${overhead.percent}%` : ''}
                      subValue={overhead ? `+${formatBytes(overhead.extraBytes)}` : undefined}
                    />
                  </div>

                  {isLargeFile(encoded.originalSize) && (
                    <ErrorBanner
                      message={`Large file: over ${formatBytes(LARGE_FILE_THRESHOLD_BYTES)}. Base64 adds about a third, so this text is slow to paste into CSS or HTML and bloats the page. Consider hosting the file and linking to it.`}
                    />
                  )}
                </>
              )}
            </div>

            <div className="min-w-0 lg:sticky lg:top-4 space-y-3">
              {encoded ? (
                <>
                  <Segmented label="Output format" options={FORMATS} value={format} onChange={setFormat} />
                  <SectionPanel
                    label={FORMAT_LABELS[format]}
                    extra={<span className="text-[11px] font-mono text-dim">{sizeLabel}</span>}
                    copyText={outputText}
                  >
                    <textarea
                      readOnly
                      aria-label={`${FORMAT_LABELS[format]} output`}
                      data-testid="image-base64-output"
                      value={outputText}
                      className="textarea-base h-56 lg:h-80 w-full font-mono text-xs break-all"
                    />
                  </SectionPanel>
                </>
              ) : (
                <div className="rounded-xl border border-dashed border-border px-4 py-10 text-center text-sm text-dim">
                  The Base64 output appears here once you choose, drop or paste a file.
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
            <div className="space-y-4 min-w-0">
              <TextAreaField
                label="Data URI"
                value={uriInput}
                onChange={value => {
                  setUriInput(value)
                  setBrokenPreview('')
                }}
                className="textarea-base h-40 font-mono"
                placeholder={PLACEHOLDER_URI}
                showClearButton
                allowFileDrop={false}
              />
              <p className="text-[11px] text-dim font-mono">
                Paste a base64 Data URI, or bare Base64 of a PNG, JPEG, GIF, WebP, SVG or PDF.
              </p>

              {uriInput.trim() && !parsed.ok && <ErrorBanner message={`Data URI: ${parsed.error}`} />}
            </div>

            <div className="min-w-0 lg:sticky lg:top-4 space-y-4">
              {parsed.ok ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
                    <StatCard label="MIME type" value={parsed.mime} />
                    <StatCard label="Decoded size" value={formatBytes(decodedLength(parsed.base64))} />
                  </div>

                  {isImageMime(parsed.mime) ? (
                    brokenPreview === parsed.dataUri ? (
                      <ErrorBanner message="The browser could not render this image. The data may be corrupt or not an image." />
                    ) : (
                      <div className="border border-border rounded-lg p-4 bg-surface flex justify-center">
                        <img
                          src={parsed.dataUri}
                          alt="Preview of the decoded image"
                          data-testid="data-uri-preview"
                          onError={() => setBrokenPreview(parsed.dataUri)}
                          className="max-h-64 max-w-full object-contain"
                        />
                      </div>
                    )
                  ) : (
                    <p className="text-xs font-mono text-dim">
                      Preview is only shown for image types. The file can still be downloaded below.
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      className="btn-primary"
                      aria-label={`Download ${decodedName}`}
                      onClick={() => downloadBytes(parsed.base64, parsed.mime, decodedName)}
                    >
                      Download {decodedName}
                    </button>
                    <CopyButton text={parsed.dataUri} label="Copy Data URI" aria-label="Copy normalized Data URI" />
                  </div>
                </>
              ) : (
                <div className="rounded-xl border border-dashed border-border px-4 py-10 text-center text-sm text-dim">
                  The decoded preview and download appear here.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </ToolLayout>
  )
}
