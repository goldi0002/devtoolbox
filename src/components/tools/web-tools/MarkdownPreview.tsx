import { useMemo, useState } from 'react'
import { CheckCircle2, Download, Eye, FileText, Pencil, Sparkles } from 'lucide-react'
import ToolLayout from '../../ToolLayout'
import CopyButton from '../../CopyButton'
import CodeInput from '../../CodeInput'
import FileDropzone from '../../ui/FileDropzone'
import StatCard from '../../ui/StatCard'
import ErrorBanner from '../../ui/ErrorBanner'
import { buildHtmlDocument, extractTitle, renderMarkdown } from '../../../utils/markdown'
import { formatReadingTime, htmlDownloadName, markdownStats } from '../../../utils/markdownStats'

const SAMPLE_MARKDOWN = `# Markdown Preview

Write Markdown on the left and get a live preview on the right.

## Features

- Headings, emphasis, and links
- Ordered and unordered lists
- Blockquotes and fenced code blocks
- Tables and inline code
- Fully client-side rendering

## Example table

| Tool | Runs where? |
| --- | --- |
| JSON Formatter | Browser |
| Markdown Preview | Browser |

> Nothing leaves your device.

1. Paste text
2. Review the preview
3. Copy the generated HTML

    npm run build
`

type View = 'edit' | 'preview'

const VIEWS: ReadonlyArray<{ value: View; label: string; icon: typeof Eye }> = [
  { value: 'edit', label: 'Edit', icon: Pencil },
  { value: 'preview', label: 'Preview', icon: Eye },
]

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024

function downloadHtml(html: string, filename: string) {
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent'

export default function MarkdownPreview() {
  const [input, setInput] = useState(SAMPLE_MARKDOWN)
  const [view, setView] = useState<View>('edit')
  const [uploadError, setUploadError] = useState('')

  const renderedHtml = useMemo(() => renderMarkdown(input), [input])
  // The tool page already has its own h1, so headings inside the preview start at h2.
  const previewHtml = useMemo(() => renderMarkdown(input, { headingOffset: 1 }), [input])
  const stats = useMemo(() => markdownStats(input), [input])
  const isBlank = input.trim() === ''

  const loadFile = async (file: File) => {
    setUploadError('')
    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadError(`${file.name} is larger than 2 MB. Try a smaller file.`)
      return
    }
    try {
      setInput(await file.text())
    } catch {
      setUploadError(`Could not read ${file.name}.`)
    }
  }

  const download = () => {
    downloadHtml(buildHtmlDocument(renderedHtml, extractTitle(input)), htmlDownloadName(extractTitle(input)))
  }

  const sampleLoaded = input === SAMPLE_MARKDOWN

  return (
    <ToolLayout
      title="Markdown Preview"
      description="Write Markdown and inspect a live HTML preview without leaving the browser"
      tag="web"
    >
      <div className="space-y-4">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 p-3 bg-surface rounded-xl shadow-soft">
          <div role="group" aria-label="Pane (small screens)" className="inline-flex rounded-lg bg-muted/40 p-1 gap-1 lg:hidden">
            {VIEWS.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                aria-pressed={view === value}
                onClick={() => setView(value)}
                className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${focusRing} ${
                  view === value ? 'bg-accent text-accent-fg shadow-soft' : 'text-dim hover:text-bright'
                }`}
              >
                <Icon size={14} aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
            <button type="button" onClick={() => setInput(SAMPLE_MARKDOWN)} className={`btn-ghost text-xs ${focusRing}`}>
              <Sparkles size={13} aria-hidden="true" />
              Load sample
            </button>
            <FileDropzone
              variant="compact"
              label="Upload .md file"
              accept=".md,.markdown,.txt,text/markdown,text/plain"
              maxBytes={MAX_UPLOAD_BYTES}
              tooLargeMessage="That file is larger than 2 MB. Try a smaller file."
              onFiles={(files) => void loadFile(files[0])}
              onError={setUploadError}
              className="btn-ghost text-xs"
            />
            <CopyButton text={input} label="Copy markdown" disabled={isBlank} />
            <button
              type="button"
              onClick={() => {
                setInput('')
                setUploadError('')
              }}
              disabled={input === ''}
              className={`btn-ghost text-xs disabled:opacity-50 disabled:cursor-not-allowed ${focusRing}`}
            >
              Clear
            </button>
          </div>
        </div>

        {uploadError && (
          <div role="alert">
            <ErrorBanner message={uploadError} />
          </div>
        )}

        {/* Editor and preview */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          <div className={view === 'edit' ? 'block' : 'hidden lg:block'}>
            <CodeInput
              value={input}
              onChange={setInput}
              language="markdown"
              label="Markdown input"
              placeholder="# Hello\n\nWrite some markdown..."
              minHeight="460px"
              maxHeight="720px"
            />
          </div>

          <section
            aria-labelledby="md-preview-title"
            className={`rounded-xl bg-surface shadow-soft overflow-hidden min-w-0 ${view === 'preview' ? 'block' : 'hidden lg:block'}`}
          >
            <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-border/70">
              <div className="flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${isBlank ? 'bg-muted' : 'bg-emerald-500'}`} aria-hidden="true" />
                <h2 id="md-preview-title" className="text-xs font-semibold text-dim">Live preview</h2>
              </div>
              <span className="text-xs text-dim">Sanitised: raw HTML is shown as text</span>
            </div>
            <div
              tabIndex={0}
              role="region"
              aria-label="Rendered preview"
              className={`p-5 sm:p-6 min-h-[460px] max-h-[720px] overflow-auto ${focusRing}`}
              data-testid="markdown-preview-pane">
              {previewHtml ? (
                <div className="markdown-preview mx-auto max-w-[72ch]" dangerouslySetInnerHTML={{ __html: previewHtml }} />
              ) : (
                <div className="flex min-h-[400px] flex-col items-center justify-center gap-2 text-center text-dim">
                  <FileText size={22} className="text-accent" aria-hidden="true" />
                  <p className="text-sm">Start typing Markdown and the rendered document appears here.</p>
                  <button
                    type="button"
                    onClick={() => setInput(SAMPLE_MARKDOWN)}
                    className={`text-xs text-accent underline underline-offset-2 rounded ${focusRing}`}
                  >
                    Load the sample
                  </button>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Status and stats */}
        <div aria-live="polite" className="space-y-3">
          <div className="flex items-center gap-2 text-sm text-dim">
            <CheckCircle2 size={16} className={isBlank ? 'text-dim' : 'text-emerald-500'} aria-hidden="true" />
            <span data-testid="markdown-status">
              {isBlank
                ? 'The editor is empty. Type or load a sample to see the preview.'
                : `Rendered ${stats.lines} ${stats.lines === 1 ? 'line' : 'lines'} (${stats.words} ${stats.words === 1 ? 'word' : 'words'}) into HTML${sampleLoaded ? ' (sample)' : ''}.`}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <StatCard label="Lines" value={stats.lines} valueClassName="text-sm font-semibold" />
            <StatCard label="Words" value={stats.words} valueClassName="text-sm font-semibold" />
            <StatCard label="Characters" value={stats.characters} valueClassName="text-sm font-semibold" />
            <StatCard label="Reading time" value={formatReadingTime(stats.readingMinutes)} valueClassName="text-sm font-semibold" />
          </div>
        </div>

        {/* Generated HTML */}
        <section aria-labelledby="md-html-title" className="rounded-xl bg-surface shadow-soft overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-border/70">
            <div>
              <h2 id="md-html-title" className="text-xs font-semibold text-dim">Generated HTML</h2>
              <p className="text-xs text-dim mt-0.5">Markup for docs, prototypes or emails. Download wraps it in a complete page.</p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={download}
                disabled={isBlank}
                className={`btn-ghost text-xs !px-2.5 !py-1 disabled:opacity-50 disabled:cursor-not-allowed ${focusRing}`}
              >
                <Download size={13} aria-hidden="true" />
                Download .html
              </button>
              <CopyButton text={renderedHtml} label="Copy HTML" disabled={isBlank} />
            </div>
          </div>
          <pre
            tabIndex={0}
            aria-label="Generated HTML"
            data-testid="markdown-html-output"
            className={`p-4 sm:p-5 text-xs leading-relaxed font-mono text-bright whitespace-pre-wrap break-words max-h-[320px] min-h-[96px] overflow-auto ${focusRing}`}
          >
            {renderedHtml || '<!-- The generated HTML appears here once you write some Markdown. -->'}
          </pre>
        </section>
      </div>
    </ToolLayout>
  )
}
