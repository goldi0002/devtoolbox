import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, ArrowRightLeft, CalendarClock, CheckCircle2, Eraser } from 'lucide-react'
import ToolLayout from '../../ToolLayout'
import CopyButton from '../../CopyButton'
import SectionPanel from '../../ui/SectionPanel'
import { QUARTZ_FIELDS, QUARTZ_PRESETS, describeQuartz, nextQuartzRuns, parseQuartz, type QuartzZone } from '../../../utils/quartzCron'
import { quartzToUnix } from '../../../utils/cronConvert'

const DEFAULT_EXPRESSION = '0 30 9 ? * MON-FRI'
const RUN_COUNT = 10
const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent'

const FIELD_HINTS = [
  '0-59, * , - /',
  '0-59, * , - /',
  '0-23, * , - /',
  '1-31, ? L W LW L-n',
  '1-12 or JAN-DEC',
  '1-7 (1 = SUN), ? L # ',
  'Optional: 1970-2099',
]

const pad = (n: number) => String(n).padStart(2, '0')

function formatRun(d: Date, zone: QuartzZone) {
  const utc = zone === 'utc'
  const y = utc ? d.getUTCFullYear() : d.getFullYear()
  const mo = (utc ? d.getUTCMonth() : d.getMonth()) + 1
  const day = utc ? d.getUTCDate() : d.getDate()
  const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][utc ? d.getUTCDay() : d.getDay()]
  const time = utc
    ? `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`
    : `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
  return { weekday: wd, date: `${y}-${pad(mo)}-${pad(day)}`, time }
}

function ZoneToggle({ zone, onChange }: { zone: QuartzZone; onChange: (z: QuartzZone) => void }) {
  return (
    <div role="group" aria-label="Time zone for next runs" className="inline-flex rounded-md border border-border p-0.5">
      {(['utc', 'local'] as const).map(z => (
        <button
          key={z}
          type="button"
          aria-pressed={zone === z}
          onClick={() => onChange(z)}
          className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${FOCUS} ${
            zone === z ? 'bg-accent text-accent-fg' : 'text-dim hover:text-bright'
          }`}
        >
          {z === 'utc' ? 'UTC' : 'Local'}
        </button>
      ))}
    </div>
  )
}

export default function QuartzCronBuilder() {
  const [expression, setExpression] = useState(DEFAULT_EXPRESSION)
  const [zone, setZone] = useState<QuartzZone>('utc')
  // Null until mounted so the server HTML and the first client render match.
  const [now, setNow] = useState<number | null>(null)

  useEffect(() => {
    setNow(Date.now())
    const id = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(id)
  }, [])

  const parsed = useMemo(() => parseQuartz(expression), [expression])
  const description = useMemo(() => (parsed.ok ? describeQuartz(expression) : ''), [parsed, expression])
  const unix = useMemo(() => (parsed.ok ? quartzToUnix(expression) : null), [parsed, expression])
  const secondTick = now === null ? null : Math.floor(now / 1000)
  const runs = useMemo(
    () => (secondTick === null || !parsed.ok ? null : nextQuartzRuns(expression, new Date(secondTick * 1000), RUN_COUNT, zone)),
    [secondTick, parsed.ok, expression, zone],
  )

  const tokens = expression.trim().split(/\s+/).filter(Boolean)
  const isEmpty = expression.trim() === ''
  const firstError = parsed.error ?? parsed.fieldErrors.find((e): e is string => Boolean(e)) ?? null

  const setField = (index: number, value: string) => {
    const next = [...tokens]
    const defaults = ['0', '*', '*', '*', '*', '?']
    while (next.length < 6) next.push(defaults[next.length])
    if (index === 6) {
      if (value.trim()) next[6] = value.trim()
      else next.length = 6
    } else next[index] = value.trim() || '*'
    setExpression(next.join(' '))
  }

  const runLines = runs?.map(r => {
    const f = formatRun(r, zone)
    return `${f.weekday} ${f.date} ${f.time}`
  }) ?? []

  return (
    <ToolLayout
      title="Quartz.NET Cron Expression Builder"
      description="Build and explain Quartz cron expressions with seconds, L, W and #, and preview the next 10 runs"
      tag="data"
    >
      <div className="space-y-5">
        <SectionPanel title="Quartz expression" dot="bg-accent">
          <div className="space-y-4">
            <div>
              <label htmlFor="quartz-input" className="mb-1.5 block text-xs text-dim">
                Quartz cron expression (6 or 7 fields: seconds minutes hours day-of-month month day-of-week [year])
              </label>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  id="quartz-input"
                  type="text"
                  value={expression}
                  onChange={e => setExpression(e.target.value)}
                  placeholder="0 0 12 * * ?"
                  spellCheck={false}
                  autoCapitalize="off"
                  autoCorrect="off"
                  autoComplete="off"
                  aria-invalid={!isEmpty && !parsed.ok}
                  aria-describedby="quartz-status"
                  className="input-base min-w-0 flex-1 py-3 text-lg tracking-wide sm:text-xl"
                />
                <div className="flex items-center gap-2">
                  <CopyButton text={expression.trim()} disabled={isEmpty} label="Copy expression" aria-label="Copy expression" />
                  <button type="button" onClick={() => setExpression('')} disabled={isEmpty} className={`btn-ghost text-xs disabled:opacity-50 ${FOCUS}`}>
                    <Eraser size={14} aria-hidden="true" />
                    Clear
                  </button>
                </div>
              </div>
              <div id="quartz-status" aria-live="polite" className="mt-2 min-h-[1.25rem] text-xs" data-testid="quartz-status">
                {isEmpty ? (
                  <span className="text-dim">Type an expression, edit the fields below or pick a preset.</span>
                ) : parsed.ok ? (
                  <span className="inline-flex items-center gap-1.5 text-dim">
                    <CheckCircle2 size={14} className="shrink-0 text-green-400" aria-hidden="true" />
                    Valid Quartz expression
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
              {QUARTZ_PRESETS.map(p => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => setExpression(p.expression)}
                  title={p.expression}
                  aria-label={`${p.label}: ${p.expression}`}
                  className={`chip ${FOCUS} ${expression.trim() === p.expression ? 'chip-active' : ''}`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <fieldset>
              <legend className="mb-2 text-xs text-dim">Edit field by field</legend>
              <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7" aria-label="Quartz fields">
                {QUARTZ_FIELDS.map((spec, i) => {
                  const err = parsed.fieldErrors[i]
                  const id = `quartz-field-${i}`
                  return (
                    <li
                      key={spec.title}
                      data-testid={id}
                      data-invalid={err ? 'true' : undefined}
                      className={`min-w-0 rounded-lg border px-2.5 py-2 ${err ? 'border-red-400 bg-red-400/10' : 'border-border bg-surface'}`}
                    >
                      <label htmlFor={id} className="block text-[11px] font-semibold text-dim">
                        {spec.title}
                      </label>
                      <input
                        id={id}
                        type="text"
                        value={tokens[i] ?? ''}
                        placeholder={i === 6 ? '(none)' : '*'}
                        onChange={e => setField(i, e.target.value)}
                        spellCheck={false}
                        autoCapitalize="off"
                        autoComplete="off"
                        className="mt-1 w-full rounded border border-border bg-bg px-2 py-1 font-mono text-sm text-bright focus:border-accent focus:outline-none"
                      />
                      <div className="mt-1 text-[11px] leading-snug text-dim">{err ?? FIELD_HINTS[i]}</div>
                    </li>
                  )
                })}
              </ol>
            </fieldset>
          </div>
        </SectionPanel>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <SectionPanel title="What it means" dot="bg-green-400" copyText={description}>
            {parsed.ok ? (
              <div className="space-y-4">
                <p className="text-base font-medium leading-relaxed text-bright" data-testid="quartz-description">
                  {description}
                </p>
                <div className="rounded-md bg-border/30 px-3 py-2 text-xs leading-relaxed text-dim" data-testid="quartz-unix">
                  {unix?.ok ? (
                    <>
                      Unix cron equivalent: <span className="font-mono text-bright">{unix.expressions[0]}</span>
                      {unix.notes[0] && unix.notes[0].startsWith('Unix cron has no seconds') ? ` (${unix.notes[0]})` : ''}
                    </>
                  ) : (
                    <>No Unix cron equivalent: {unix?.error}</>
                  )}
                  <Link to="/cron-unix-quartz-converter" className={`ml-1 inline-flex items-center gap-1 text-accent underline underline-offset-2 ${FOCUS}`}>
                    <ArrowRightLeft size={12} aria-hidden="true" />
                    Open the converter
                  </Link>
                </div>
              </div>
            ) : (
              <div className="py-4 text-center text-xs text-dim">
                <p>{isEmpty ? 'The plain-English meaning appears here.' : 'Fix the expression to see what it means.'}</p>
                <button type="button" onClick={() => setExpression(DEFAULT_EXPRESSION)} className={`btn-ghost mt-3 text-xs ${FOCUS}`}>
                  Try <span className="font-mono">{DEFAULT_EXPRESSION}</span>
                </button>
              </div>
            )}
          </SectionPanel>

          <SectionPanel title={`Next ${RUN_COUNT} runs`} dot="bg-accent" extra={<ZoneToggle zone={zone} onChange={setZone} />} copyText={runLines.join('\n')}>
            {!parsed.ok ? (
              <div className="py-4 text-center text-xs text-dim">No runs to show until the expression is valid.</div>
            ) : runs === null ? (
              <div className="py-4 text-center text-xs text-dim">Calculating upcoming runs…</div>
            ) : runs.length === 0 ? (
              <div className="py-4 text-center text-xs text-dim">No run before the end of 2099 (for example 31 February never happens).</div>
            ) : (
              <div>
                <p className="mb-2 flex items-center gap-1.5 text-[11px] text-dim">
                  <CalendarClock size={12} aria-hidden="true" />
                  <span>Times shown in {zone === 'utc' ? 'UTC' : 'your local time zone'}</span>
                </p>
                <ol className="divide-y divide-border/60" data-testid="quartz-runs">
                  {runs.map((r, i) => {
                    const f = formatRun(r, zone)
                    return (
                      <li key={r.getTime()} className="flex items-baseline gap-2 py-1.5 text-sm" data-testid="quartz-run">
                        <span className="w-5 shrink-0 text-right text-[11px] tabular-nums text-dim">{i + 1}</span>
                        <span className="w-9 shrink-0 font-semibold text-accent">{f.weekday}</span>
                        <span className="font-mono tabular-nums text-bright">{f.date}</span>
                        <span className="font-mono tabular-nums text-bright">{f.time}</span>
                      </li>
                    )
                  })}
                </ol>
              </div>
            )}
          </SectionPanel>
        </div>

        <details className="rounded-xl bg-surface shadow-soft">
          <summary className={`cursor-pointer rounded-xl px-4 py-2.5 text-xs font-semibold text-subtle ${FOCUS}`}>Quartz special characters</summary>
          <dl className="grid grid-cols-1 gap-x-6 gap-y-2 border-t border-border/70 px-4 py-3 sm:grid-cols-2">
            {[
              ['?', 'No specific value. Required in exactly one of day of month and day of week.'],
              ['L', 'Last: L in day of month is the last day; 6L in day of week is the last Friday.'],
              ['L-3', 'Three days before the last day of the month.'],
              ['W', 'Nearest weekday: 15W is the Monday to Friday closest to the 15th, within the month.'],
              ['LW', 'The last weekday (Monday to Friday) of the month.'],
              ['#', 'n-th weekday: 6#3 is the third Friday of the month (1 = Sunday, 7 = Saturday).'],
              ['a/n', 'Start at a, then every n: 0/15 in seconds is 0, 15, 30, 45.'],
              ['Year', 'Optional seventh field, 1970-2099: 0 0 12 * * ? 2027 runs only in 2027.'],
            ].map(([symbol, meaning]) => (
              <div key={symbol} className="min-w-0">
                <dt className="font-mono text-sm text-bright">{symbol}</dt>
                <dd className="text-xs leading-relaxed text-dim">{meaning}</dd>
              </div>
            ))}
          </dl>
        </details>
      </div>
    </ToolLayout>
  )
}
