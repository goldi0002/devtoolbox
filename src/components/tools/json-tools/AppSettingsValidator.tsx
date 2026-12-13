import { useMemo, useState } from 'react'
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react'
import CodeInput from '../../CodeInput'
import CodeBlock from '../../CodeBlock'
import ToolLayout from '../../ToolLayout'
import SectionPanel from '../../ui/SectionPanel'
import { SAMPLE_APPSETTINGS, formatAppSettings, toEnvironmentVariables, validateAppSettings, type Severity } from '../../../utils/appSettings'

type View = 'formatted' | 'env' | 'keys'

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent'

const VIEWS: { value: View; label: string }[] = [
  { value: 'formatted', label: 'Formatted JSON' },
  { value: 'env', label: 'Environment variables' },
  { value: 'keys', label: 'Configuration keys' },
]

const SEVERITY_STYLE: Record<Severity, { icon: typeof AlertCircle; color: string; label: string }> = {
  error: { icon: AlertCircle, color: 'text-red-400', label: 'Error' },
  warning: { icon: AlertTriangle, color: 'text-amber-400', label: 'Warning' },
  info: { icon: Info, color: 'text-sky-400', label: 'Note' },
}

export default function AppSettingsValidator() {
  const [text, setText] = useState(SAMPLE_APPSETTINGS)
  const [indent, setIndent] = useState(2)
  const [view, setView] = useState<View>('formatted')

  const report = useMemo(() => (text.trim() ? validateAppSettings(text) : null), [text])
  const counts = useMemo(() => {
    const c = { error: 0, warning: 0, info: 0 }
    report?.findings.forEach(f => c[f.severity]++)
    return c
  }, [report])

  const output = useMemo(() => {
    if (!report || report.value === undefined) return ''
    if (view === 'formatted') return formatAppSettings(report.value, indent)
    if (view === 'env') return toEnvironmentVariables(report.entries)
    return report.entries.map(e => `${e.key} = ${e.value}`).join('\n')
  }, [report, view, indent])

  const parsed = report?.value !== undefined

  return (
    <ToolLayout
      title="appsettings.json Validator & Formatter"
      description="Check an ASP.NET Core appsettings.json for syntax errors, duplicate keys, bad log levels and secrets, then format it or export it as environment variables"
      tag="json"
    >
      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="min-w-0 space-y-2">
            <span className="block text-xs text-dim">appsettings.json (comments and trailing commas allowed, as in .NET)</span>
            <CodeInput
              value={text}
              onChange={setText}
              language="json"
              label="appsettings.json input"
              placeholder="Paste appsettings.json or appsettings.Development.json…"
              sampleValue={SAMPLE_APPSETTINGS}
              sampleLabel="Load sample"
              minHeight="360px"
            />
          </div>

          <SectionPanel title="Validation" dot={counts.error ? 'bg-red-400' : counts.warning ? 'bg-amber-400' : 'bg-green-400'}>
            {!report ? (
              <p className="py-6 text-center text-xs text-dim">Paste a settings file to check it.</p>
            ) : (
              <div className="space-y-3" data-testid="appsettings-report">
                <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm" aria-live="polite" data-testid="appsettings-summary">
                  {report.ok ? (
                    <span className="inline-flex items-center gap-1.5 font-medium text-bright">
                      <CheckCircle2 size={16} className="text-green-400" aria-hidden="true" />
                      {parsed ? '.NET can load this file' : 'Valid'}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 font-medium text-bright">
                      <AlertCircle size={16} className="text-red-400" aria-hidden="true" />
                      {parsed ? 'Problems that break or change configuration' : 'Not valid JSON'}
                    </span>
                  )}
                  <span className="text-xs text-dim">
                    {counts.error} error{counts.error === 1 ? '' : 's'}, {counts.warning} warning{counts.warning === 1 ? '' : 's'}, {counts.info} note
                    {counts.info === 1 ? '' : 's'}
                    {parsed ? `, ${report.entries.length} keys` : ''}
                  </span>
                </p>
                {report.findings.length === 0 ? (
                  <p className="text-xs text-dim">No problems found.</p>
                ) : (
                  <ul className="max-h-[420px] space-y-2 overflow-y-auto pr-1" tabIndex={0} aria-label="Findings">
                    {report.findings.map((f, i) => {
                      const s = SEVERITY_STYLE[f.severity]
                      const Icon = s.icon
                      return (
                        <li key={i} className="flex items-start gap-2 rounded-md border border-border/70 px-3 py-2 text-xs" data-severity={f.severity}>
                          <Icon size={14} className={`mt-px shrink-0 ${s.color}`} aria-label={s.label} />
                          <div className="min-w-0 leading-relaxed">
                            <span className="text-bright">{f.message}</span>
                            {(f.line || f.key) && (
                              <span className="mt-0.5 block break-all font-mono text-[11px] text-dim">
                                {f.line ? `Line ${f.line}` : ''}
                                {f.line && f.key ? ' · ' : ''}
                                {f.key ?? ''}
                              </span>
                            )}
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                )}
                {report.hasComments && parsed && (
                  <p className="text-[11px] text-dim">The file has comments. .NET accepts them; the formatted output drops them.</p>
                )}
              </div>
            )}
          </SectionPanel>
        </div>

        {parsed && (
          <SectionPanel
            title="Output"
            dot="bg-accent"
            extra={
              <div className="flex flex-wrap items-center gap-2">
                <div role="group" aria-label="Output view" className="inline-flex flex-wrap rounded-md border border-border p-0.5">
                  {VIEWS.map(v => (
                    <button
                      key={v.value}
                      type="button"
                      aria-pressed={view === v.value}
                      onClick={() => setView(v.value)}
                      className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${FOCUS} ${
                        view === v.value ? 'bg-accent text-accent-fg' : 'text-dim hover:text-bright'
                      }`}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
                {view === 'formatted' && (
                  <select
                    value={indent}
                    onChange={e => setIndent(Number(e.target.value))}
                    aria-label="Indentation"
                    className="rounded border border-border bg-surface px-2 py-1 text-xs text-bright"
                  >
                    <option value={2}>2 spaces</option>
                    <option value={4}>4 spaces</option>
                  </select>
                )}
              </div>
            }
          >
            {view === 'env' && (
              <p className="mb-2 text-xs text-dim">
                Double underscore (<span className="font-mono">__</span>) stands for <span className="font-mono">:</span> and works on every OS, in Docker,
                Kubernetes and Azure App Service.
              </p>
            )}
            <CodeBlock
              code={output}
              language={view === 'formatted' ? 'json' : 'text'}
              label={view === 'formatted' ? 'appsettings.json' : view === 'env' ? '.env' : 'Configuration keys'}
              maxHeight="520px"
            />
          </SectionPanel>
        )}
      </div>
    </ToolLayout>
  )
}
