import { useEffect, useId, useState } from 'react'
import { Download } from 'lucide-react'
import ToolLayout from '../../ToolLayout'
import CopyButton from '../../CopyButton'
import ErrorBanner from '../../ui/ErrorBanner'
import FileDropzone from '../../ui/FileDropzone'
import TextAreaField from '../../ui/TextAreaField'
import {
  DEFAULT_SVG_OPTIONS,
  MAX_PRECISION,
  clampPrecision,
  looksLikeSvg,
  optimizeSvg,
  optimizedFileName,
  type SvgOptimizeOptions,
  type SvgOptimizeResult,
} from '../../../utils/svgOptimizer'
import { formatBytes } from '../../../utils/imageCompress'

const SAMPLE = `<?xml version="1.0" encoding="UTF-8"?>
<!-- Exported from a drawing app -->
<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">
  <metadata>Icon v2</metadata>
  <path d="M12.000000 2.000000 L22.000000 12.000000 L12.000000 22.000000 L2.000000 12.000000 Z" fill="#000000"/>
</svg>`

type ToggleKey = 'removeComments' | 'removeMetadata' | 'minifyPaths' | 'removeScripts'

const TOGGLES: { key: ToggleKey; label: string; hint: string }[] = [
  { key: 'removeComments', label: 'Remove comments', hint: 'Drops HTML-style comments.' },
  { key: 'removeMetadata', label: 'Remove metadata', hint: 'Drops metadata blocks from editors and licences.' },
  { key: 'minifyPaths', label: 'Minify paths and numbers', hint: 'Shorter path commands, rounded numbers.' },
  {
    key: 'removeScripts',
    label: 'Remove scripts',
    hint: 'Drops script elements, on* event attributes and javascript: links from the output.',
  },
]

const PANEL = 'rounded-xl border border-border bg-surface p-3 sm:p-4'
const LABEL = 'text-xs font-mono text-dim'

/**
 * Blob URL for an SVG string, so it can be shown in an <img>. Browsers never run scripts or load
 * external resources inside an SVG used as an image, and the markup is never put in the page DOM.
 */
function useSvgUrl(text: string | null): string | null {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!text) {
      setUrl(null)
      return
    }
    const next = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' }))
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [text])
  return url
}

function downloadSvg(text: string, fileName: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' }))
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

function Preview({ title, alt, url, empty }: { title: string; alt: string; url: string | null; empty: string }) {
  return (
    <figure className="space-y-2">
      <figcaption className={LABEL}>{title}</figcaption>
      {url ? (
        <img
          src={url}
          alt={alt}
          className="h-40 w-full rounded-lg border border-border bg-white object-contain p-2 sm:h-48"
        />
      ) : (
        <div className="flex h-40 items-center justify-center rounded-lg border border-dashed border-border px-2 text-center text-xs text-dim sm:h-48">
          {empty}
        </div>
      )}
    </figure>
  )
}

export default function SvgOptimizer() {
  const precisionId = useId()
  const [input, setInput] = useState(SAMPLE)
  const [fileName, setFileName] = useState<string | undefined>(undefined)
  const [options, setOptions] = useState<SvgOptimizeOptions>(DEFAULT_SVG_OPTIONS)
  const [result, setResult] = useState<SvgOptimizeResult | null>(null)
  const [fileError, setFileError] = useState('')

  useEffect(() => {
    let cancelled = false
    const timer = setTimeout(() => {
      optimizeSvg(input, options).then(next => {
        if (!cancelled) setResult(next)
      })
    }, 150)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [input, options])

  const output = result?.ok ? result.output : null
  const originalUrl = useSvgUrl(looksLikeSvg(input) ? input : null)
  const optimizedUrl = useSvgUrl(output)

  const setToggle = (key: ToggleKey, value: boolean) => {
    setOptions(prev => ({ ...prev, [key]: value }))
  }

  const uploadFile = async (file: File) => {
    setFileError('')
    try {
      setInput(await file.text())
      setFileName(file.name)
    } catch {
      setFileError('Could not read this file.')
    }
  }

  const loadSample = () => {
    setInput(SAMPLE)
    setFileName(undefined)
    setFileError('')
  }

  const clearAll = () => {
    setInput('')
    setFileName(undefined)
    setFileError('')
  }

  const savedText = result?.ok ? `${result.savedPercent}%` : '—'
  const savedClass = result?.ok && result.savedPercent < 0 ? 'text-rose-700 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'
  const downloadName = optimizedFileName(fileName)
  const hasInput = input.trim().length > 0

  return (
    <ToolLayout
      title="SVG Optimizer"
      description="Shrink SVG files and compare the result. Processed in your browser, never uploaded."
      tag="svg"
    >
      <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
        {/* Left: input and options */}
        <div className="min-w-0 space-y-4">
          <div className={`${PANEL} space-y-3`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className={LABEL}>Input</h3>
              <div className="flex items-center gap-2">
                <button type="button" className="btn-ghost" onClick={loadSample}>
                  Load sample
                </button>
                <button type="button" className="btn-ghost" onClick={clearAll} disabled={!hasInput}>
                  Clear input
                </button>
              </div>
            </div>
            <FileDropzone
              label="Upload an SVG file"
              accept=".svg,image/svg+xml"
              maxBytes={5 * 1024 * 1024}
              tooLargeMessage="This file is larger than 5 MB. Choose a smaller SVG."
              onFiles={files => void uploadFile(files[0])}
              onError={setFileError}
              selectedName={fileName}
            />
            {fileError && <ErrorBanner message={fileError} />}
            <TextAreaField
              label="Original SVG"
              value={input}
              onChange={value => {
                setInput(value)
                setFileName(undefined)
              }}
              placeholder="Paste SVG markup here"
              rows={12}
              showClearButton={false}
            />
          </div>

          <fieldset className={`${PANEL} space-y-3 text-xs font-mono`}>
            <legend className="mb-1 px-1 text-xs font-mono text-dim">Options</legend>
            {TOGGLES.map(toggle => (
              <div key={toggle.key} className="flex items-start gap-2">
                <input
                  id={`${precisionId}-${toggle.key}`}
                  type="checkbox"
                  className="mt-0.5"
                  checked={options[toggle.key]}
                  aria-describedby={`${precisionId}-${toggle.key}-hint`}
                  onChange={e => setToggle(toggle.key, e.target.checked)}
                />
                <div>
                  <label htmlFor={`${precisionId}-${toggle.key}`} className="cursor-pointer text-bright">
                    {toggle.label}
                  </label>
                  <p id={`${precisionId}-${toggle.key}-hint`} className="font-sans text-[11px] text-dim">
                    {toggle.hint}
                  </p>
                </div>
              </div>
            ))}
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor={precisionId} className="text-bright">
                Precision (decimal places)
              </label>
              <input
                id={precisionId}
                type="number"
                min={0}
                max={MAX_PRECISION}
                step={1}
                value={options.precision}
                disabled={!options.minifyPaths}
                onChange={e => setOptions(prev => ({ ...prev, precision: clampPrecision(Number(e.target.value) || 0) }))}
                className="w-16 rounded border border-border bg-surface px-2 py-1 text-bright disabled:opacity-50"
              />
            </div>
            <p className="text-[11px] text-dim">
              Lower precision makes smaller files but rounds coordinates more. Compare the previews after each change.
            </p>
          </fieldset>
        </div>

        {/* Right: sticky results */}
        <div className="min-w-0 space-y-4 lg:sticky lg:top-20">
          <div role="status" aria-live="polite">
            {result && !result.ok && hasInput && <ErrorBanner message={result.error} />}
            {!hasInput && <ErrorBanner message="Paste an SVG, upload a .svg file or load the sample to begin." />}
          </div>

          {result?.ok && (
            <div className="grid grid-cols-3 gap-3 text-xs font-mono" data-testid="svg-stats">
              <div className="rounded-lg bg-surface px-3 py-2 shadow-soft">
                <div className="mb-1 text-dim">Original</div>
                <div className="text-bright">{formatBytes(result.before)}</div>
              </div>
              <div className="rounded-lg bg-surface px-3 py-2 shadow-soft">
                <div className="mb-1 text-dim">Optimized</div>
                <div className="text-bright">{formatBytes(result.after)}</div>
              </div>
              <div className="rounded-lg bg-surface px-3 py-2 shadow-soft">
                <div className="mb-1 text-dim">Saved</div>
                <div className={savedClass}>{savedText}</div>
              </div>
            </div>
          )}

          <div className={`${PANEL} grid grid-cols-1 gap-3 sm:grid-cols-2`}>
            <Preview title="Original preview" alt="Original SVG preview" url={originalUrl} empty="Nothing to preview yet." />
            <Preview
              title="Optimized preview"
              alt="Optimized SVG preview"
              url={optimizedUrl}
              empty="Optimized preview appears here."
            />
            <p className="text-[11px] text-dim sm:col-span-2">
              Previews are rendered as images, so scripts and external resources inside the SVG never run.
            </p>
          </div>

          {output !== null && (
            <div className={`${PANEL} space-y-2`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className={LABEL}>Optimized SVG</span>
                <div className="flex items-center gap-2">
                  <CopyButton text={output} label="Copy" />
                  <button type="button" className="btn-primary" onClick={() => downloadSvg(output, downloadName)}>
                    <Download size={14} aria-hidden="true" className="mr-1 inline" />
                    Download {downloadName}
                  </button>
                </div>
              </div>
              <pre
                data-testid="svg-output"
                tabIndex={0}
                aria-label="Optimized SVG markup"
                className="max-h-64 overflow-auto whitespace-pre-wrap break-all rounded border border-border bg-muted/30 p-3 font-mono text-xs text-bright"
              >
                {output}
              </pre>
            </div>
          )}
        </div>
      </div>
    </ToolLayout>
  )
}
