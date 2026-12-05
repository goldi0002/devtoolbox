import { useEffect, useMemo, useState } from 'react'
import { AlertCircle, CheckCircle2, Clock } from 'lucide-react'
import ToolLayout from '../../ToolLayout'
import CopyButton from '../../CopyButton'
import TextAreaField from '../../ui/TextAreaField'
import SectionPanel from '../../ui/SectionPanel'
import {
  OFFSETS,
  ZONE_OPTIONS,
  LOCAL_ZONE,
  clockReadout,
  describeKind,
  detectInput,
  formatDate,
  relativeTime,
  shiftTimestamp,
  type ClockReadout,
} from '../../../utils/timestamp'

const DEFAULT_INPUT = '1710460800'

/** The ticking clock owns its own state so only this row re-renders each tick. Not a live region. */
function LiveClock({ onUse }: { onUse: () => void }) {
  const [readout, setReadout] = useState<ClockReadout | null>(null)

  useEffect(() => {
    const tick = () => setReadout(clockReadout(Date.now()))
    tick()
    const id = window.setInterval(tick, 100)
    return () => window.clearInterval(id)
  }, [])

  const cells: ReadonlyArray<[string, string]> = [
    ['Unix seconds', readout?.seconds ?? ''],
    ['Unix milliseconds', readout?.milliseconds ?? ''],
    ['ISO 8601 (UTC)', readout?.iso ?? ''],
  ]

  return (
    <SectionPanel
      title="Current time"
      dot="bg-green-400"
      action={<button type="button" onClick={onUse} className="btn-ghost text-xs">Use in converter</button>}
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3" data-testid="live-clock">
        {cells.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <div className="text-xs text-dim mb-1">{label}</div>
            <div className="flex items-center gap-2 min-h-[1.75rem]">
              <span className="text-base sm:text-lg font-mono text-bright tabular-nums truncate min-w-0">
                {value || ' '}
              </span>
              {value && <CopyButton text={value} aria-label={`Copy current ${label}`} />}
            </div>
          </div>
        ))}
      </div>
    </SectionPanel>
  )
}

export default function TimestampConverter() {
  const [input, setInput] = useState('')
  const [zone, setZone] = useState(LOCAL_ZONE)
  const [mounted, setMounted] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    setMounted(true)
    setInput(DEFAULT_INPUT)
  }, [])

  const detected = useMemo(() => detectInput(input), [input])
  const output = useMemo(() => (detected.date ? formatDate(detected.date, zone) : null), [detected, zone])
  // Computed only when the input changes so the live summary is not re-announced every second.
  const relative = useMemo(
    () => (mounted && detected.date ? relativeTime(detected.date.getTime(), Date.now()) : ''),
    [mounted, detected],
  )

  const useCurrentTime = () => {
    setNotice('')
    setInput(Date.now().toString())
  }

  const applyOffset = (deltaMs: number) => {
    const base = detected.date ? detected.date.getTime() : Date.now()
    const next = shiftTimestamp(base, deltaMs)
    if (next === null) {
      setNotice('That offset is outside the supported date range.')
      return
    }
    setNotice('')
    setInput(next.toString())
  }

  const isLocal = zone === LOCAL_ZONE
  const zoneLabel = ZONE_OPTIONS.find(z => z.value === zone)?.label ?? zone
  const prefix = isLocal ? 'Local' : zoneLabel

  const groups: ReadonlyArray<{ title: string; rows: ReadonlyArray<[string, string]> }> = output
    ? [
        { title: 'Unix epoch', rows: [['Unix seconds', output.unixSeconds], ['Unix milliseconds', output.unixMilliseconds]] },
        { title: 'Standard formats', rows: [['ISO 8601', output.iso], ['UTC', output.utc]] },
        {
          title: `${prefix} time${output.zoneName ? ` (${output.zoneName})` : ''}`,
          rows: [
            [`${prefix} date/time`, output.local],
            [`${prefix} date`, output.localeDate],
            [`${prefix} time`, output.localeTime],
          ],
        },
      ]
    : []

  return (
    <ToolLayout
      title="Timestamp Converter"
      description="Convert Unix timestamps into readable dates and back again in your browser"
      tag="data"
    >
      <div className="space-y-5">
        <LiveClock onUse={useCurrentTime} />

        <SectionPanel title="Convert" dot="bg-accent">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Quick actions">
              <button type="button" onClick={useCurrentTime} className="btn-primary">Use current time</button>
              {OFFSETS.map(o => (
                <button
                  key={o.label}
                  type="button"
                  onClick={() => applyOffset(o.ms)}
                  className="btn-ghost font-mono"
                  aria-label={`Shift by ${o.label}`}
                >
                  {o.label}
                </button>
              ))}
              <button type="button" onClick={() => { setNotice(''); setInput('') }} className="btn-ghost sm:ml-auto">Clear</button>
            </div>

            <TextAreaField
              label="Input"
              value={input}
              onChange={setInput}
              className="textarea-base h-24"
              placeholder="1710460800 or 2026-03-18T09:30:00Z"
              showClearButton={false}
            />

            <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:justify-between">
              <div aria-live="polite" className="text-xs min-h-[1.25rem]" data-testid="detect-status">
                {detected.error ? (
                  <span className="inline-flex items-start gap-1.5 text-red-400">
                    <AlertCircle size={14} className="mt-px shrink-0" aria-hidden="true" />
                    <span>{detected.error}</span>
                  </span>
                ) : detected.date ? (
                  <span className="inline-flex flex-wrap items-center gap-x-1.5 text-dim">
                    <CheckCircle2 size={14} className="text-green-400 shrink-0" aria-hidden="true" />
                    <span>Detected: <strong className="text-bright font-semibold">{describeKind(detected.kind)}</strong></span>
                    {relative && <span>· {relative}</span>}
                  </span>
                ) : (
                  <span className="text-dim">Paste seconds, milliseconds, an ISO string or a local date string.</span>
                )}
                {notice && <span className="block text-red-400">{notice}</span>}
              </div>

              <label className="flex items-center gap-2 text-xs text-dim">
                <Clock size={14} aria-hidden="true" />
                <span>Time zone</span>
                <select
                  value={zone}
                  onChange={e => setZone(e.target.value)}
                  className="bg-surface text-bright border border-border rounded px-2 py-1 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {ZONE_OPTIONS.map(z => <option key={z.value} value={z.value}>{z.label}</option>)}
                </select>
              </label>
            </div>
          </div>
        </SectionPanel>

        {!mounted ? (
          <div className="rounded-xl bg-surface shadow-soft px-4 py-8 text-xs text-dim">Loading timestamp preview…</div>
        ) : output ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {groups.map(group => (
              <SectionPanel key={group.title} title={group.title}>
                <ul className="space-y-3">
                  {group.rows.map(([label, value]) => (
                    <li key={label}>
                      <div className="flex items-center justify-between gap-2 mb-0.5">
                        <span className="text-xs text-dim">{label}</span>
                        <CopyButton text={value} aria-label={`Copy ${label}`} />
                      </div>
                      <div className="text-sm font-mono text-bright break-all leading-relaxed">{value}</div>
                    </li>
                  ))}
                </ul>
              </SectionPanel>
            ))}
          </div>
        ) : !detected.error ? (
          <div className="rounded-xl bg-surface shadow-soft px-4 py-8 text-xs text-dim text-center">
            Converted timestamps and formatted dates will appear here.
          </div>
        ) : null}
      </div>
    </ToolLayout>
  )
}
