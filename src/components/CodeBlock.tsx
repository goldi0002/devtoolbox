import CopyButton from './CopyButton'
import ShareButton from './ui/ShareTool'
import ClientOnly from './ClientOnly'
import ReactCodeMirror, { EditorView } from '@uiw/react-codemirror'
import { useEditorLanguage } from '../hooks/useEditorLanguage'
import { ToolDataShare } from '../types/share'
import { useState, useCallback, useMemo } from 'react'
import type { Statistics } from '@uiw/react-codemirror'
import { foldGutter, codeFolding } from '@codemirror/language'
import { appEditorTheme } from '../lib/editorTheme'

type StatusType = 'ready' | 'editing' | 'saved' | 'error' | 'loading' | 'copied'

const STATUS_CONFIG: Record<StatusType, { label: string; color: string }> = {
  ready: { label: 'Ready', color: 'bg-green-500/50' },
  editing: { label: 'Editing', color: 'bg-yellow-400/60' },
  saved: { label: 'Saved', color: 'bg-blue-400/60' },
  error: { label: 'Error', color: 'bg-red-500/60' },
  loading: { label: 'Loading', color: 'bg-gray-400/50' },
  copied: { label: 'Copied', color: 'bg-accent/60' },
}

interface CodeBlockProps {
  code: string
  language?: string
  label?: string
  maxHeight?: string
  minHeight?: string
  showLineNumbers?: boolean
  readOnly?: boolean
  shareTool?: ToolDataShare
  onChange?: (value: string) => void
  theme?: 'light' | 'dark' | 'none'
  isForInput?: boolean
  status?: StatusType
  /** Small status pill shown in the header, e.g. "Formatted". */
  badge?: string
}

export default function CodeBlock({
  code,
  language = 'text',
  label,
  maxHeight = '320px',
  minHeight,
  showLineNumbers = true,
  readOnly = true,
  shareTool,
  onChange,
  theme = 'none',
  isForInput = false,
  status: externalStatus,
  badge,
}: CodeBlockProps) {
  const [internalStatus, setInternalStatus] = useState<StatusType>('ready')
  const [cursorPos, setCursorPos] = useState({ line: 1, col: 1 })

  const languageExtensions = useEditorLanguage(language)
  const extensions = useMemo(() => [
    ...languageExtensions,
    ...appEditorTheme,
    EditorView.contentAttributes.of({ 'aria-label': label ?? `${language ?? 'Code'} output` }),
    codeFolding(),
    foldGutter(),
  ], [languageExtensions, label, language])
  // Use external status if provided, otherwise use internal
  const activeStatus = externalStatus ?? internalStatus
  const { label: statusLabel, color: statusColor } = STATUS_CONFIG[activeStatus]

  const handleChange = useCallback((value: string) => {
    if (!externalStatus) setInternalStatus('editing')
    onChange?.(value)
  }, [onChange, externalStatus])

  const handleFocus = useCallback(() => {
    if (!externalStatus && !readOnly) setInternalStatus('editing')
  }, [externalStatus, readOnly])

  const handleBlur = useCallback(() => {
    if (!externalStatus && !readOnly) setInternalStatus('ready')
  }, [externalStatus, readOnly])

  const handleStatistics = useCallback((data: Statistics) => {
    const newLine = data.line.number
    const newCol = data.selection.main.head - data.line.from + 1

    setCursorPos(prev => {
      if (prev.line === newLine && prev.col === newCol) return prev  // ← no change, no re-render
      return { line: newLine, col: newCol }
    })
  }, [])
  if (!isForInput && !code) return null

  return (
    <div className="rounded-xl bg-surface overflow-hidden shadow-soft">
      <div className="flex min-h-[42px] items-center justify-between px-4 py-1.5 border-b border-border/70">
        <span className="text-[13px] text-dim">{label ?? language}</span>
        <div className="flex items-center gap-2">
          {badge && (
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${badge === 'Error' ? 'bg-rose-500/15 text-rose-700 dark:text-rose-400' : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'}`}>{badge}</span>
          )}
          {!badge && <CopyButton text={code} />}
          {shareTool && (
            <ShareButton data={shareTool} size="sm" disabled={false} />
          )}
        </div>
      </div>

      {/* CodeMirror with dark theme */}
      <div
        className="overflow-auto"
        style={{ 
          maxHeight,
          minHeight,
          scrollbarWidth: 'thin',
        }}
        onFocus={handleFocus}
        onBlur={handleBlur}
      >
        <ClientOnly
          fallback={
            <pre className="p-4 text-xs font-mono text-bright leading-relaxed whitespace-pre-wrap break-all overflow-x-auto">
              {code}
            </pre>
          }
        >
          <ReactCodeMirror
            value={code}
            extensions={extensions}
            theme={theme}
            editable={!readOnly}
            basicSetup={{
              lineNumbers: showLineNumbers,
              foldGutter: false,
              highlightActiveLine: false,
              highlightActiveLineGutter: false,
              bracketMatching: true,
              syntaxHighlighting: true,
              autocompletion: false,
            }}
            style={{
              fontSize: '13px',
              fontFamily: 'var(--font-mono, ui-monospace, "SF Mono", Menlo, Consolas, monospace)',
            }}
            onChange={handleChange}
            onStatistics={handleStatistics}
          />
        </ClientOnly>
      </div>

      <div className="flex items-center justify-between px-4 py-1.5 border-t border-border/70 text-subtle text-xs">
        <span>Ln {cursorPos.line}, Col {cursorPos.col}</span>
        <div className="flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full transition-colors duration-300 ${statusColor}`} />
          <span>{statusLabel}</span>
        </div>
      </div>
    </div>
  )
}