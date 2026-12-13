import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, ArrowRight, Repeat } from 'lucide-react'
import ToolLayout from '../../ToolLayout'
import CopyButton from '../../CopyButton'
import SectionPanel from '../../ui/SectionPanel'
import { detectDialect, quartzToUnix, unixToQuartz, type CronDialect } from '../../../utils/cronConvert'
import { describeQuartz, nextQuartzRuns } from '../../../utils/quartzCron'
import { nextCronRuns } from '../../../utils/cronParser'

type Direction = 'auto' | 'unix-to-quartz' | 'quartz-to-unix'

const RUN_COUNT = 5
const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent'

const DIRECTIONS: { value: Direction; label: string }[] = [
  { value: 'auto', label: 'Detect' },
  { value: 'unix-to-quartz', label: 'Unix → Quartz' },
  { value: 'quartz-to-unix', label: 'Quartz → Unix' },
]

const EXAMPLES: { label: string; expression: string }[] = [
  { label: 'Weekdays 09:30 (Unix)', expression: '30 9 * * 1-5' },
  { label: 'Every 15 min (Unix)', expression: '*/15 * * * *' },
  { label: '@daily (Unix)', expression: '@daily' },
  { label: '1st or Monday (Unix)', expression: '0 0 1 * 1' },
  { label: 'Noon daily (Quartz)', expression: '0 0 12 * * ?' },
  { label: 'Every 5 min from :02 (Quartz)', expression: '0 2/5 * * * ?' },
  { label: 'Last day (Quartz)', expression: '0 0 18 L * ?' },
]

const pad = (n: number) => String(n).padStart(2, '0')
const fmtUtc = (d: Date, seconds: boolean) =>
  `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getUTCDay()]} ${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(
    d.getUTCHours(),
  )}:${pad(d.getUTCMinutes())}${seconds ? `:${pad(d.getUTCSeconds())}` : ''}`

function runsFor(dialect: CronDialect, expressions: string[], from: Date): Date[] {
  const all = expressions.flatMap(e => (dialect === 'unix' ? nextCronRuns(e, from, RUN_COUNT, 'utc') : nextQuartzRuns(e, from, RUN_COUNT, 'utc')))
  const unique = [...new Map(all.map(d => [d.getTime(), d])).values()]
  return unique.sort((a, b) => a.getTime() - b.getTime()).slice(0, RUN_COUNT)
}

function RunList({ title, runs, seconds, testId }: { title: string; runs: Date[] | null; seconds: boolean; testId: string }) {
  return (
    <div className="min-w-0">
      <h3 className="mb-1.5 text-[11px] font-semibold text-dim">{title}</h3>
      {runs === null ? (
        <p className="text-xs text-dim">Calculating…</p>
      ) : runs.length === 0 ? (
        <p className="text-xs text-dim">No upcoming run.</p>
      ) : (
        <ol className="space-y-1" data-testid={testId}>
          {runs.map(r => (
            <li key={r.getTime()} className="font-mono text-xs tabular-nums text-bright">
              {fmtUtc(r, seconds)}
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

export default function CronUnixQuartzConverter() {
  const [input, setInput] = useState('30 9 * * 1-5')
  const [direction, setDirection] = useState<Direction>('auto')
  // Null until mounted so the server HTML and the first client render match.
  const [now, setNow] = useState<number | null>(null)
  useEffect(() => setNow(Date.now()), [])

  const detected = detectDialect(input)
  const source: CronDialect | null = direction === 'auto' ? detected : direction === 'unix-to-quartz' ? 'unix' : 'quartz'
  const target: CronDialect | null = source === null ? null : source === 'unix' ? 'quartz' : 'unix'

  const result = useMemo(() => {
    if (!input.trim() || source === null) return null
    return source === 'unix' ? unixToQuartz(input) : quartzToUnix(input)
  }, [input, source])

  const runs = useMemo(() => {
    if (now === null || !result?.ok || source === null || target === null) return null
    const from = new Date(Math.floor(now / 60000) * 60000)
    return { source: runsFor(source, [input.trim()], from), target: runsFor(target, result.expressions, from) }
  }, [now, result, source, target, input])

  const quartzText = result?.ok ? (target === 'quartz' ? result.expressions : [input.trim()]) : []
  let meaning: string[] = []
  try {
    meaning = quartzText.map(q => describeQuartz(q))
  } catch {
    meaning = []
  }

  const label = (d: CronDialect) => (d === 'unix' ? 'Unix cron' : 'Quartz')

  return (
    <ToolLayout
      title="Cron Unix ⇄ Quartz Converter"
      description="Convert 5-field Unix cron expressions to Quartz (seconds, ?, 1 = Sunday) and back, with notes on what changes and the next runs side by side"
      tag="data"
    >
      <div className="space-y-5">
        <SectionPanel title="Expression" dot="bg-accent">
          <div className="space-y-4">
            <div role="group" aria-label="Conversion direction" className="inline-flex flex-wrap rounded-md border border-border p-0.5">
              {DIRECTIONS.map(d => (
                <button
                  key={d.value}
                  type="button"
                  aria-pressed={direction === d.value}
                  onClick={() => setDirection(d.value)}
                  className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${FOCUS} ${
                    direction === d.value ? 'bg-accent text-accent-fg' : 'text-dim hover:text-bright'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
            <div>
              <label htmlFor="cron-convert-input" className="mb-1.5 block text-xs text-dim">
                Unix cron (5 fields or @daily) or Quartz (6 or 7 fields, starting with seconds)
              </label>
              <input
                id="cron-convert-input"
                type="text"
                value={input}
                onChange={e => setInput(e.target.value)}
                placeholder="30 9 * * 1-5"
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                autoComplete="off"
                aria-describedby="cron-convert-detected"
                className="input-base w-full py-3 text-lg tracking-wide sm:text-xl"
              />
              <p id="cron-convert-detected" className="mt-2 text-xs text-dim" data-testid="cron-convert-detected">
                {!input.trim()
                  ? 'Type an expression or pick an example.'
                  : source === null
                    ? 'Could not tell the format: Unix cron has 5 fields, Quartz has 6 or 7.'
                    : `${direction === 'auto' ? 'Detected' : 'Reading as'} ${label(source)}, converting to ${label(target as CronDialect)}.`}
              </p>
            </div>
            <div role="group" aria-label="Examples" className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-dim">Examples</span>
              {EXAMPLES.map(ex => (
                <button
                  key={ex.expression}
                  type="button"
                  onClick={() => {
                    setInput(ex.expression)
                    setDirection('auto')
                  }}
                  title={ex.expression}
                  className={`chip ${FOCUS} ${input.trim() === ex.expression ? 'chip-active' : ''}`}
                >
                  {ex.label}
                </button>
              ))}
            </div>
          </div>
        </SectionPanel>

        {result && (
          <SectionPanel title={target ? `${label(target)} result` : 'Result'} dot={result.ok ? 'bg-green-400' : 'bg-red-400'}>
            {!result.ok ? (
              <p className="flex items-start gap-2 text-sm text-bright" role="alert" data-testid="cron-convert-error">
                <AlertCircle size={16} className="mt-0.5 shrink-0 text-red-400" aria-hidden="true" />
                {result.error}
              </p>
            ) : (
              <div className="space-y-4">
                <ul className="space-y-2">
                  {result.expressions.map(expr => (
                    <li key={expr} className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-bg px-3 py-2">
                      <span className="font-mono text-lg text-bright" data-testid="cron-convert-output">
                        {expr}
                      </span>
                      <CopyButton text={expr} label="Copy" aria-label={`Copy ${expr}`} />
                    </li>
                  ))}
                </ul>
                {meaning.length > 0 && (
                  <p className="text-sm text-bright">
                    <span className="text-dim">Meaning: </span>
                    {meaning.join(' Plus: ')}
                  </p>
                )}
                {result.notes.length > 0 && (
                  <ul className="list-disc space-y-1 pl-5 text-xs leading-relaxed text-dim" data-testid="cron-convert-notes">
                    {result.notes.map(n => (
                      <li key={n}>{n}</li>
                    ))}
                  </ul>
                )}
                {source && target && (
                  <div className="rounded-md border border-border/70 px-3 py-3">
                    <p className="mb-3 flex items-center gap-1.5 text-xs text-dim">
                      <Repeat size={12} aria-hidden="true" />
                      Next {RUN_COUNT} runs in UTC, input and result side by side
                    </p>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <RunList title={`Input (${label(source)})`} runs={runs?.source ?? null} seconds={source === 'quartz'} testId="cron-convert-runs-source" />
                      <RunList title={`Result (${label(target)})`} runs={runs?.target ?? null} seconds={target === 'quartz'} testId="cron-convert-runs-target" />
                    </div>
                  </div>
                )}
              </div>
            )}
          </SectionPanel>
        )}

        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-dim">
          <Link to="/quartz-cron-builder" className={`inline-flex items-center gap-1 text-accent underline underline-offset-2 ${FOCUS}`}>
            Build a Quartz expression field by field <ArrowRight size={12} aria-hidden="true" />
          </Link>
          <Link to="/cron-parser" className={`inline-flex items-center gap-1 text-accent underline underline-offset-2 ${FOCUS}`}>
            Explain a Unix cron expression <ArrowRight size={12} aria-hidden="true" />
          </Link>
        </p>
      </div>
    </ToolLayout>
  )
}
