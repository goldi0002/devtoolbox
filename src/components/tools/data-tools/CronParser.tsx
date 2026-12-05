import { useEffect, useMemo, useState } from 'react'
import { AlertCircle, CalendarClock, CheckCircle2, Eraser } from 'lucide-react'
import ToolLayout from '../../ToolLayout'
import CopyButton from '../../CopyButton'
import SectionPanel from '../../ui/SectionPanel'
import StatCard from '../../ui/StatCard'
import {
  CRON_FIELD_INFO,
  CRON_PRESETS,
  analyzeCron,
  formatCronRun,
  nextCronRuns,
  normalizedFields,
  parseCronExpression,
  relativeIn,
  runsPerMatchingDay,
  summarizeField,
  type CronZone,
} from '../../../utils/cronParser'

const DEFAULT_CRON = '*/15 * * * *'
const RUN_COUNT = 10

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent'

const CHEAT_SHEET: ReadonlyArray<{ symbol: string; meaning: string; example: string }> = [
  { symbol: '*', meaning: 'Every value in the field', example: '* in hour = every hour' },
  { symbol: ',', meaning: 'A list of values', example: '1,15 in day of month = on the 1st and 15th' },
  { symbol: '-', meaning: 'An inclusive range', example: '1-5 in day of week = Monday to Friday' },
  { symbol: '/', meaning: 'A step (every n-th value)', example: '*/15 in minute = 0, 15, 30, 45' },
  { symbol: '?', meaning: 'No specific value (same as *), day fields only', example: '0 0 ? * MON' },
  { symbol: 'JAN-DEC, SUN-SAT', meaning: 'Names instead of numbers (case-insensitive)', example: '0 0 * JAN-MAR MON-FRI' },
  { symbol: '@daily', meaning: 'Macros: @yearly, @annually, @monthly, @weekly, @daily, @midnight, @hourly', example: '@daily = 0 0 * * *' },
]

function ZoneToggle({ zone, onChange }: { zone: CronZone; onChange: (z: CronZone) => void }) {
  const options: ReadonlyArray<{ value: CronZone; label: string }> = [
    { value: 'utc', label: 'UTC' },
    { value: 'local', label: 'Local' },
  ]
  return (
    <div role="group" aria-label="Time zone for next runs" className="inline-flex rounded-md border border-border p-0.5">
      {options.map(o => (
        <button
          key={o.value}
          type="button"
          aria-pressed={zone === o.value}
          onClick={() => onChange(o.value)}
          className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${FOCUS} ${
            zone === o.value ? 'bg-accent text-accent-fg' : 'text-dim hover:text-bright'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export default function CronParser() {
  const [cron, setCron] = useState(DEFAULT_CRON)
  const [zone, setZone] = useState<CronZone>('utc')
  // Null until mounted so the server HTML and the first client render match.
  const [now, setNow] = useState<number | null>(null)
  const [localName, setLocalName] = useState('')

  useEffect(() => {
    setNow(Date.now())
    setLocalName(Intl.DateTimeFormat().resolvedOptions().timeZone || 'local time')
    const id = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(id)
  }, [])

  const analysis = useMemo(() => analyzeCron(cron), [cron])
  const parsed = useMemo(() => (analysis.isValid ? parseCronExpression(cron) : null), [analysis, cron])
  const normalized = useMemo(() => normalizedFields(cron), [cron])
  const minuteTick = now === null ? null : Math.floor(now / 60_000)
  const runs = useMemo(
    () => (minuteTick === null || !analysis.isValid ? null : nextCronRuns(cron, new Date(minuteTick * 60_000), RUN_COUNT, zone)),
    [minuteTick, analysis.isValid, cron, zone],
  )

  const isEmpty = cron.trim() === ''
  const firstError = analysis.error ?? analysis.fieldErrors.find((e): e is string => e !== null) ?? null
  const bothDays = normalized !== null && !normalized[2].startsWith('*') && !normalized[4].startsWith('*')
  const perDay = normalized ? runsPerMatchingDay(normalized) : null
  const zoneLabel = zone === 'utc' ? 'UTC' : localName || 'local time'
  const description = parsed?.description ?? ''

  const runLines =
    runs?.map(r => {
      const f = formatCronRun(r, zone)
      return `${f.weekday} ${f.date} ${f.time}`
    }) ?? []

  const fieldCount = analysis.fields.length

  return (
    <ToolLayout
      title="Cron Expression Parser"
      description="Explain a 5-field cron expression in plain English and preview its next runs, in your browser"
      tag="data"
    >
      <div className="space-y-5">
        <SectionPanel title="Cron expression" dot="bg-accent">
          <div className="space-y-4">
            <div>
              <label htmlFor="cron-input" className="mb-1.5 block text-xs text-dim">
                Cron expression (5 fields, or a macro like @daily)
              </label>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  id="cron-input"
                  type="text"
                  value={cron}
                  onChange={e => setCron(e.target.value)}
                  placeholder="* * * * *"
                  spellCheck={false}
                  autoCapitalize="off"
                  autoCorrect="off"
                  autoComplete="off"
                  aria-invalid={!isEmpty && !analysis.isValid}
                  aria-describedby="cron-status"
                  className="input-base min-w-0 flex-1 py-3 text-lg tracking-wide sm:text-xl"
                />
                <div className="flex items-center gap-2">
                  <CopyButton
                    text={cron.trim()}
                    disabled={isEmpty}
                    label="Copy expression"
                    aria-label="Copy expression"
                  />
                  <button
                    type="button"
                    onClick={() => setCron('')}
                    disabled={isEmpty}
                    className={`btn-ghost text-xs disabled:opacity-50 ${FOCUS}`}
                  >
                    <Eraser size={14} aria-hidden="true" />
                    Clear
                  </button>
                </div>
              </div>
              <div id="cron-status" aria-live="polite" className="mt-2 min-h-[1.25rem] text-xs" data-testid="cron-status">
                {isEmpty ? (
                  <span className="text-dim">Type an expression or pick a preset below.</span>
                ) : analysis.isValid ? (
                  <span className="inline-flex flex-wrap items-center gap-x-1.5 text-dim">
                    <CheckCircle2 size={14} className="shrink-0 text-green-400" aria-hidden="true" />
                    <span>Valid expression</span>
                    {analysis.macro && (
                      <span>
                        · {analysis.macro} = <span className="font-mono text-bright">{analysis.fields.join(' ')}</span>
                      </span>
                    )}
                  </span>
                ) : (
                  <span className="inline-flex items-start gap-1.5 text-bright">
                    <AlertCircle size={14} className="mt-px shrink-0 text-red-400" aria-hidden="true" />
                    <span>{firstError}</span>
                  </span>
                )}
              </div>
            </div>

            <div role="group" aria-label="Presets" className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-dim">Presets</span>
              {CRON_PRESETS.map(p => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => setCron(p.cron)}
                  title={p.cron}
                  aria-label={`${p.label}: ${p.cron}`}
                  className={`chip ${FOCUS} ${cron.trim() === p.cron ? 'chip-active' : ''}`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5" aria-label="Cron fields">
              {CRON_FIELD_INFO.map((info, i) => {
                const token = analysis.fields[i]
                const err = analysis.fieldErrors[i]
                const present = token !== undefined
                const summary = present && !err ? summarizeField(token, i) : ''
                return (
                  <li
                    key={info.title}
                    data-testid={`cron-field-${i}`}
                    data-invalid={err ? 'true' : undefined}
                    className={`min-w-0 rounded-lg border px-3 py-2 ${
                      err ? 'border-red-400 bg-red-400/10' : 'border-border bg-surface'
                    }`}
                  >
                    <div className="text-[11px] font-semibold text-dim">{info.title}</div>
                    <div className="mt-0.5 break-all font-mono text-lg text-bright">{present ? token : '–'}</div>
                    {err ? (
                      <div className="mt-1 text-[11px] leading-snug text-bright">{err}</div>
                    ) : (
                      <div className="mt-1 text-[11px] leading-snug text-dim">{summary || info.range}</div>
                    )}
                  </li>
                )
              })}
            </ol>
            {!isEmpty && !analysis.isValid && analysis.error && fieldCount > 0 && (
              <p className="text-[11px] text-dim">Fields are read left to right: minute, hour, day of month, month, day of week.</p>
            )}
          </div>
        </SectionPanel>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <SectionPanel
            title="What it means"
            dot="bg-green-400"
            copyText={description}
          >
            {parsed ? (
              <div className="space-y-4">
                <p className="text-base font-medium leading-relaxed text-bright" data-testid="cron-description">
                  {description}
                </p>
                {bothDays && (
                  <p className="rounded-md bg-border/30 px-3 py-2 text-xs leading-relaxed text-dim">
                    Both day-of-month and day-of-week are set, so standard cron runs the job when <strong className="text-bright">either</strong> one matches, not both.
                  </p>
                )}
                <dl className="space-y-1.5 border-t border-border/60 pt-3 text-xs" aria-label="Field by field">
                  {CRON_FIELD_INFO.map((info, i) => (
                    <div key={info.title} className="flex gap-3">
                      <dt className="w-24 shrink-0 text-dim">{info.title}</dt>
                      <dd className="min-w-0 text-bright">{normalized ? summarizeField(normalized[i], i) : ''}</dd>
                    </div>
                  ))}
                </dl>
                <div className="grid grid-cols-2 gap-3">
                  <StatCard
                    label="Next run"
                    value={runs && runs[0] && now !== null ? relativeIn(runs[0].getTime(), now) : '…'}
                    valueClassName="text-lg font-semibold font-mono"
                    subValue={runs && runs[0] ? `${formatCronRun(runs[0], zone).weekday} ${formatCronRun(runs[0], zone).time} ${zone === 'utc' ? 'UTC' : 'local'}` : undefined}
                  />
                  <StatCard
                    label="Runs per matching day"
                    value={String(perDay ?? 0)}
                    valueClassName="text-lg font-semibold font-mono"
                    subValue={perDay === 1 ? 'once a day' : 'minutes x hours'}
                  />
                </div>
              </div>
            ) : (
              <div className="py-4 text-center text-xs text-dim" data-testid="cron-empty">
                <p>{isEmpty ? 'The plain-English meaning appears here.' : 'Fix the highlighted field to see the meaning.'}</p>
                <button type="button" onClick={() => setCron(DEFAULT_CRON)} className={`btn-ghost mt-3 text-xs ${FOCUS}`}>
                  Try <span className="font-mono">{DEFAULT_CRON}</span>
                </button>
              </div>
            )}
          </SectionPanel>

          <SectionPanel
            title={`Next ${RUN_COUNT} runs`}
            dot="bg-accent"
            extra={<ZoneToggle zone={zone} onChange={setZone} />}
            copyText={runLines.join('\n')}
          >
            {!analysis.isValid ? (
              <div className="py-4 text-center text-xs text-dim">
                {isEmpty ? 'Upcoming run times appear here.' : 'No runs to show until the expression is valid.'}
              </div>
            ) : runs === null ? (
              <div className="py-4 text-center text-xs text-dim">Calculating upcoming runs…</div>
            ) : runs.length === 0 ? (
              <div className="py-4 text-center text-xs text-dim">
                No run found in the next 8 years (for example 31 February never happens).
              </div>
            ) : (
              <div>
                <p className="mb-2 flex items-center gap-1.5 text-[11px] text-dim">
                  <CalendarClock size={12} aria-hidden="true" />
                  <span>Times shown in {zoneLabel}</span>
                </p>
                <ol className="divide-y divide-border/60" data-testid="cron-runs">
                  {runs.map((r, i) => {
                    const f = formatCronRun(r, zone)
                    return (
                      <li key={r.getTime()} className="flex items-baseline gap-2 py-1.5 text-sm" data-testid="cron-run">
                        <span className="w-5 shrink-0 text-right text-[11px] tabular-nums text-dim">{i + 1}</span>
                        <span className="w-9 shrink-0 font-semibold text-accent">{f.weekday}</span>
                        <span className="font-mono tabular-nums text-bright">{f.date}</span>
                        <span className="font-mono tabular-nums text-bright">{f.time}</span>
                        <span className="ml-auto text-right text-xs text-dim">{now === null ? '' : relativeIn(r.getTime(), now)}</span>
                      </li>
                    )
                  })}
                </ol>
              </div>
            )}
          </SectionPanel>
        </div>

        <details className="rounded-xl bg-surface shadow-soft">
          <summary className={`cursor-pointer rounded-xl px-4 py-2.5 text-xs font-semibold text-subtle ${FOCUS}`}>
            Syntax cheat sheet
          </summary>
          <div className="space-y-3 border-t border-border/70 px-4 py-3">
            <p className="font-mono text-xs text-dim">
              minute (0-59) · hour (0-23) · day of month (1-31) · month (1-12) · day of week (0-7, 0 and 7 are Sunday)
            </p>
            <dl className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
              {CHEAT_SHEET.map(row => (
                <div key={row.symbol} className="min-w-0">
                  <dt className="font-mono text-sm text-bright">{row.symbol}</dt>
                  <dd className="text-xs leading-relaxed text-dim">
                    {row.meaning}. <span className="font-mono">{row.example}</span>
                  </dd>
                </div>
              ))}
            </dl>
            <p className="text-xs text-dim">L, W and # (Quartz extensions) are not supported and are reported as errors.</p>
          </div>
        </details>
      </div>
    </ToolLayout>
  )
}
