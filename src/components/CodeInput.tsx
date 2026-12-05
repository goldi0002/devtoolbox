import { useState, useCallback, useMemo } from 'react'
import ClientOnly from './ClientOnly'
import FileDropzone from './ui/FileDropzone'
import { checkFiles } from '../utils/fileDropzone'
import ReactCodeMirror, { EditorView } from '@uiw/react-codemirror'
import { useEditorLanguage } from '../hooks/useEditorLanguage'
import { Copy, Check, Trash2, Play } from 'lucide-react'
import { appEditorTheme } from '../lib/editorTheme'

/** Types offered by the upload button. Dropped files are not filtered, so YAML and other text still work. */
const UPLOAD_ACCEPT = '.txt,.json,.js,.ts,.html,.css,.xml,.sql,.md,.csv,.svg'

interface CodeInputProps {
  value: string
  onChange: (value: string) => void
  language?: string
  label?: string
  placeholder?: string
  minHeight?: string
  maxHeight?: string
  showLineNumbers?: boolean
  showStatusBar?: boolean
  onRun?: () => void
  runLabel?: string
  disabled?: boolean
  sampleValue?: string
  sampleLabel?: string
  /** HTML rows attribute — accepted for compatibility but not used by CodeMirror */
  rows?: number
  /** File types offered by the upload picker. Defaults to common code and text types. */
  uploadAccept?: string
}

export default function CodeInput({
  value,
  onChange,
  language = 'text',
  label,
  placeholder = 'Start typing…',
  minHeight = '220px',
  maxHeight = '480px',
  showLineNumbers = true,
  showStatusBar = true,
  onRun,
  runLabel = 'Run',
  disabled = false,
  sampleValue,
  sampleLabel = 'Load Sample',
  rows: _rows,
  uploadAccept = UPLOAD_ACCEPT,
}: CodeInputProps) {
  const [cursor, setCursor] = useState({ line: 1, col: 1 })
  const languageExtensions = useEditorLanguage(language)
  const [isFocused, setIsFocused] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [copied, setCopied] = useState(false)
  const [fileError, setFileError] = useState('')

  const handleChange = useCallback(
    (val: string) => { if (!disabled) onChange(val) },
    [disabled, onChange]
  )

  const lineCount = value ? value.split('\n').length : 1
  const byteSize = useMemo(() => {
    if (!value) return '0 B'
    const bytes = new TextEncoder().encode(value).length
    return bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB`
  }, [value])

  const handleCopy = async () => {
    if (!value) return
    await navigator.clipboard.writeText(value)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const readFile = (file: File) => {
    const reader = new FileReader()
    reader.onload = (event) => {
      const content = event.target?.result as string
      if (content !== undefined) onChange(content)
    }
    reader.readAsText(file)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    if (disabled) return
    const { accepted } = checkFiles(Array.from(e.dataTransfer.files))
    if (accepted.length === 0) return
    setFileError('')
    readFile(accepted[0])
  }

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      className={`rounded-xl bg-surface transition-shadow overflow-hidden shadow-soft ${
        isDragging ? 'ring-2 ring-accent' : isFocused ? 'ring-2 ring-accent/40' : ''
      }`}
    >
      {/* ── Header ─────────────────────────────────────────── */}
      <div className="flex min-h-[42px] flex-wrap items-center justify-between gap-2 px-4 py-1.5 border-b border-border/70">
        <div className="flex items-center gap-3">
          {label && <span className="text-[13px] text-dim">{label}</span>}
        </div>

        <div className="flex items-center gap-2">
          {/* Sample Button */}
          {sampleValue && !disabled && (
            <button
              type="button"
              onClick={() => onChange(sampleValue)}
              className="text-[13px] px-2 py-1 rounded-md text-accent hover:bg-border/60 transition-colors"
            >
              {sampleLabel}
            </button>
          )}

          {/* Upload File */}
          {!disabled && (
            <FileDropzone
              variant="compact"
              label="Upload"
              accept={uploadAccept}
              onFiles={files => {
                setFileError('')
                readFile(files[0])
              }}
              onError={setFileError}
              className="gap-1 text-[13px] text-accent px-2 py-1 rounded-md hover:bg-border/60 transition-colors"
            />
          )}

          {/* Copy Button */}
          {value && (
            <button
              type="button"
              onClick={handleCopy}
              title="Copy code"
              className="flex items-center gap-1 text-[13px] text-accent px-2 py-1 rounded-md hover:bg-border/60 transition-colors"
            >
              {copied ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
              <span className="hidden sm:inline">{copied ? 'Copied' : 'Copy'}</span>
            </button>
          )}

          {/* Clear button */}
          {value && !disabled && (
            <button
              type="button"
              onClick={() => onChange('')}
              aria-label="Clear editor"
              title="Clear editor"
              className="text-rose-500 hover:bg-rose-500/10 transition-colors p-1 rounded-md"
            >
              <Trash2 size={13} />
            </button>
          )}

          {/* Run button */}
          {onRun && (
            <button
              type="button"
              onClick={onRun}
              disabled={!value.trim() || disabled}
              className="flex items-center gap-1.5 text-[13px] px-3 py-1 rounded-md
                bg-accent text-accent-fg font-medium hover:brightness-110 transition
                disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Play size={11} fill="currentColor" />
              {runLabel}
            </button>
          )}
        </div>
      </div>

      {fileError && (
        <p role="alert" className="px-3.5 py-1.5 text-xs text-red-500 border-b border-border/70">
          {fileError}
        </p>
      )}

      {/* ── Editor ─────────────────────────────────────────── */}
      <div
        className="overflow-auto relative"
        style={{ minHeight, maxHeight }}
      >
        {/* Placeholder — shown when empty and not focused */}
        {!value && !isFocused && (
          <div
            className="absolute inset-0 pointer-events-none px-4 py-3 text-sm text-subtle select-none flex flex-col items-center justify-center text-center gap-2"
          >
            <p className="text-xs">{placeholder}</p>
            <p className="text-[11px] text-muted">Drag & drop a file or paste content directly</p>
          </div>
        )}

        <ClientOnly
          fallback={
            <textarea
              value={value}
              onChange={e => handleChange(e.target.value)}
              placeholder={placeholder}
              spellCheck={false}
              disabled={disabled}
              className="w-full h-full p-4 text-sm font-mono text-bright bg-transparent
                resize-none border-none outline-none leading-relaxed"
              style={{ minHeight, fontFamily: 'var(--font-mono, ui-monospace, "SF Mono", Menlo, Consolas, monospace)' }}
            />
          }
        >
          <ReactCodeMirror
            value={value}
            onChange={handleChange}
            extensions={[
              ...languageExtensions,
              ...appEditorTheme,
              EditorView.contentAttributes.of({ 'aria-label': label || 'Code input' }),
              EditorView.updateListener.of(update => {
                if (update.selectionSet) {
                  const sel = update.state.selection.main
                  const line = update.state.doc.lineAt(sel.head)
                  setCursor({
                    line: line.number,
                    col: sel.head - line.from + 1,
                  })
                }
              }),
              EditorView.domEventHandlers({
                focus: () => { setIsFocused(true); return false },
                blur:  () => { setIsFocused(false); return false },
              }),
            ]}
            theme="none"
            editable={!disabled}
            basicSetup={{
              lineNumbers: showLineNumbers,
              foldGutter: true,
              highlightActiveLine: true,
              highlightActiveLineGutter: true,
              bracketMatching: true,
              syntaxHighlighting: true,
              autocompletion: true,
              closeBrackets: true,
              indentOnInput: true,
            }}
            style={{
              fontSize: '13px',
              fontFamily: 'var(--font-mono, ui-monospace, "SF Mono", Menlo, Consolas, monospace)',
            }}
          />
        </ClientOnly>
      </div>

      {/* ── Status bar ─────────────────────────────────────── */}
      {showStatusBar && (
        <div className="flex items-center justify-between px-4 py-1.5 border-t border-border/70 text-subtle text-xs select-none">
          <span>Ln {cursor.line}, Col {cursor.col} · {lineCount} {lineCount === 1 ? 'line' : 'lines'}</span>
          <span>{byteSize} · {disabled ? 'Read only' : isFocused ? 'Editing' : 'Ready'}</span>
        </div>
      )}
    </div>
  )
}
