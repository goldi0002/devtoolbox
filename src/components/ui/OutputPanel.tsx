import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import CopyButton from '../CopyButton'
import { Download, WrapText, Check, AlertCircle, Workflow, ChevronDown } from 'lucide-react'
import { compress } from '../../lib/share'
import { serializePipelineToHash } from '../../utils/pipelineEngine'

interface OutputPanelProps {
  label?: string
  value?: string
  content?: string
  error?: string
  placeholder?: string
  /** Height class or min height for output box */
  heightClass?: string
  surface?: 'muted' | 'surface'
  language?: string
}

export default function OutputPanel({
  label = 'Output',
  value,
  content,
  error = '',
  placeholder = 'Output will appear here...',
  heightClass = 'min-h-[140px] max-h-[400px]',
  surface = 'surface',
  language = 'text',
}: OutputPanelProps) {
  const navigate = useNavigate()
  const [wordWrap, setWordWrap] = useState(true)
  const [downloaded, setDownloaded] = useState(false)
  const [pipeOpen, setPipeOpen] = useState(false)

  const textVal = value ?? content ?? ''
  const lineCount = textVal ? textVal.split('\n').length : 0
  const charCount = textVal.length
  const byteSize = textVal ? (new Blob([textVal]).size < 1024 ? `${new Blob([textVal]).size} B` : `${(new Blob([textVal]).size / 1024).toFixed(1)} KB`) : '0 B'

  const handleDownload = () => {
    if (!textVal) return
    const blob = new Blob([textVal], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    const ext = language === 'json' ? 'json' : language === 'html' ? 'html' : language === 'xml' ? 'xml' : language === 'yaml' ? 'yaml' : 'txt'
    link.download = `output-${Date.now()}.${ext}`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)

    setDownloaded(true)
    setTimeout(() => setDownloaded(false), 2000)
  }

  return (
    <div className="flex flex-col rounded-xl bg-surface overflow-hidden shadow-soft">
      {/* Panel Header */}
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-border/70">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-emerald-500/80" />
          <span className="text-xs font-semibold text-subtle">{label}</span>
          {textVal && (
            <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-border/60 text-dim font-medium">
              {lineCount} {lineCount === 1 ? 'line' : 'lines'} • {charCount} chars ({byteSize})
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {/* Word Wrap Toggle */}
          <button
            type="button"
            onClick={() => setWordWrap(!wordWrap)}
            aria-label={wordWrap ? "Disable word wrap" : "Enable word wrap"}
            title={wordWrap ? "Disable Word Wrap" : "Enable Word Wrap"}
            className={`p-1 rounded text-xs transition-colors ${
              wordWrap ? 'bg-accent/20 text-accent' : 'text-dim hover:text-bright hover:bg-border/60'
            }`}
          >
            <WrapText size={14} />
          </button>

          {/* Download Button */}
          {textVal && !error && (
            <button
              type="button"
              onClick={handleDownload}
              aria-label="Download output"
              title="Download Output"
              className="p-1.5 rounded text-xs font-mono text-dim hover:text-bright hover:bg-border/60 transition-colors flex items-center gap-1"
            >
              {downloaded ? <Check size={14} className="text-emerald-400" /> : <Download size={14} />}
            </button>
          )}

          {/* Pipe To Dropdown */}
          {textVal && !error && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setPipeOpen(!pipeOpen)}
                title="Pipe output to another tool or pipeline"
                className="flex items-center gap-1 px-2 py-1 rounded text-xs font-mono text-dim hover:text-bright hover:bg-border/60 transition-colors border border-border/50"
              >
                <Workflow size={12} className="text-accent" />
                <span>Pipe to...</span>
                <ChevronDown size={10} />
              </button>

              {pipeOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setPipeOpen(false)}
                  />
                  <div className="absolute right-0 top-full mt-1 w-48 rounded-lg border border-border bg-surface shadow-lg z-50 py-1 text-xs font-mono">
                    <button
                      onClick={() => {
                        setPipeOpen(false)
                        const hash = serializePipelineToHash({
                          input: textVal,
                          steps: [
                            { id: 'step-1', operationId: 'json-prettify', enabled: true, options: { indent: 2, sortKeys: false } }
                          ]
                        })
                        navigate(`/pipeline-studio#recipe=${hash}`)
                      }}
                      className="w-full text-left px-3 py-1.5 hover:bg-border/60 text-bright flex items-center justify-between"
                    >
                      <span>Pipeline Studio</span>
                      <span className="text-[10px] text-accent font-semibold">Chain</span>
                    </button>
                    <div className="h-px bg-border/60 my-1" />
                    <button
                      onClick={() => {
                        setPipeOpen(false)
                        navigate(`/json-formatter#${compress(textVal)}`)
                      }}
                      className="w-full text-left px-3 py-1.5 hover:bg-border/60 text-dim hover:text-bright"
                    >
                      JSON Formatter
                    </button>
                    <button
                      onClick={() => {
                        setPipeOpen(false)
                        navigate(`/jwt#${compress(textVal)}`)
                      }}
                      className="w-full text-left px-3 py-1.5 hover:bg-border/60 text-dim hover:text-bright"
                    >
                      JWT Decoder
                    </button>
                    <button
                      onClick={() => {
                        setPipeOpen(false)
                        navigate(`/base64#${compress(textVal)}`)
                      }}
                      className="w-full text-left px-3 py-1.5 hover:bg-border/60 text-dim hover:text-bright"
                    >
                      Base64 Encoder
                    </button>
                    <button
                      onClick={() => {
                        setPipeOpen(false)
                        navigate(`/sha256#${compress(textVal)}`)
                      }}
                      className="w-full text-left px-3 py-1.5 hover:bg-border/60 text-dim hover:text-bright"
                    >
                      SHA-256 Checksum
                    </button>
                    <button
                      onClick={() => {
                        setPipeOpen(false)
                        navigate(`/text-diff#${compress(textVal)}`)
                      }}
                      className="w-full text-left px-3 py-1.5 hover:bg-border/60 text-dim hover:text-bright"
                    >
                      Text Diff
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Copy Button */}
          {textVal && <CopyButton text={textVal} />}
        </div>
      </div>

      {/* Panel Body */}
      <div
        tabIndex={0}
        role="region"
        aria-label={label}
        className={`p-3.5 overflow-auto ${heightClass} font-mono text-xs leading-relaxed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent`}
      >
        {error ? (
          <div className="flex items-start gap-2 text-rose-500 bg-rose-500/10 p-3 rounded-lg border border-rose-500/20">
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            <div>
              <div className="font-semibold text-xs mb-1">Execution Error</div>
              <div className="whitespace-pre-wrap break-all opacity-90">{error}</div>
            </div>
          </div>
        ) : textVal ? (
          <pre
            className={`text-bright ${
              wordWrap ? 'whitespace-pre-wrap break-all' : 'whitespace-pre overflow-x-auto'
            }`}
          >
            {textVal}
          </pre>
        ) : (
          <span className="text-subtle select-none italic">{placeholder}</span>
        )}
      </div>
    </div>
  )
}

