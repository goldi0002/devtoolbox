import { useMemo, useState } from 'react'
import { calculateCidr, splitSubnet, bitsOf, ipToNumber, prefixToNetmask, CidrResult } from '../../utils/cidr'
import CopyButton from '../CopyButton'

const PRESET_CIDRS = [
  '192.168.1.0/24',
  '10.0.0.0/16',
  '172.16.0.0/12',
  '192.168.0.1/28',
  '10.100.50.0/22',
  '1.1.1.1/32',
]

const COMMON_PREFIXES = [8, 16, 20, 24, 26, 28, 30, 31, 32]
const SPLIT_LIMIT = 64

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent'
const CARD = 'rounded-xl bg-surface shadow-soft'
const LABEL = 'text-[11px] font-semibold uppercase tracking-wider text-dim'
const COPY = '!text-dim'

function Copy({ text, what }: { text: string; what: string }) {
  return <CopyButton text={text} aria-label={`Copy ${what}`} className={COPY} />
}

function ValueCard({ label, value, hint, copy }: { label: string; value: string; hint?: string; copy?: string }) {
  return (
    <div className="flex items-start justify-between gap-2 rounded-lg border border-border bg-bg px-3 py-2.5">
      <div className="min-w-0">
        <div className={LABEL}>{label}</div>
        <div className="mt-0.5 break-all font-mono text-sm font-semibold text-bright" data-testid={`cidr-${label.toLowerCase().replace(/[^a-z]+/g, '-')}`}>
          {value}
        </div>
        {hint && <div className="mt-0.5 text-[11px] text-dim">{hint}</div>}
      </div>
      <Copy text={copy ?? value} what={label.toLowerCase()} />
    </div>
  )
}

function BitRow({ label, bits, prefix }: { label: string; bits: string; prefix: number }) {
  const groups = [0, 1, 2, 3].map(g => bits.slice(g * 8, g * 8 + 8))
  return (
    <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
      <span className="w-14 shrink-0 text-xs text-dim">{label}</span>
      <div
        role="img"
        aria-label={`${label} binary ${groups.join('.')}, first ${prefix} bits are network bits`}
        className="flex flex-wrap gap-x-2 font-mono text-sm"
      >
        {groups.map((g, gi) => (
          <span key={gi} aria-hidden="true" className="tracking-wider">
            {g.split('').map((b, bi) => (
              <span key={bi} className={gi * 8 + bi < prefix ? 'font-bold text-accent' : 'text-dim'}>
                {b}
              </span>
            ))}
          </span>
        ))}
      </div>
    </div>
  )
}

export default function CidrCalculator() {
  const [inputCidr, setInputCidr] = useState('192.168.1.0/24')
  const [splitPrefix, setSplitPrefix] = useState<number | null>(null)

  const { result, error } = useMemo<{ result: CidrResult | null; error: string | null }>(() => {
    if (!inputCidr.trim()) return { result: null, error: null }
    try {
      return { result: calculateCidr(inputCidr), error: null }
    } catch (err) {
      return { result: null, error: err instanceof Error ? err.message : 'Invalid CIDR format' }
    }
  }, [inputCidr])

  const setPrefix = (p: number) => {
    const ipPart = inputCidr.trim().split('/')[0]
    setInputCidr(`${ipPart}/${p}`)
  }

  const split = useMemo(() => {
    if (!result || splitPrefix === null || splitPrefix <= result.prefix) return null
    try {
      return splitSubnet(inputCidr, splitPrefix, SPLIT_LIMIT)
    } catch {
      return null
    }
  }, [result, splitPrefix, inputCidr])

  const splitOptions = result ? Array.from({ length: Math.min(32, result.prefix + 8) - result.prefix }, (_, i) => result.prefix + 1 + i) : []
  const activeSplit = result && splitPrefix !== null && splitPrefix > result.prefix ? splitPrefix : ''

  const summary = result
    ? `Network: ${result.networkAddress}/${result.prefix}\nNetmask: ${result.netmask}\nWildcard: ${result.wildcard}\nBroadcast: ${result.broadcastAddress}\nHosts: ${result.firstUsableIp} - ${result.lastUsableIp} (${result.usableHosts} usable)`
    : ''

  const maskBits = result ? bitsOf(prefixToNetmask(result.prefix)) : ''
  const ipBits = result ? bitsOf(ipToNumber(result.ip)) : ''
  const hostNote = result
    ? result.prefix === 32
      ? 'Single host route'
      : result.prefix === 31
        ? 'Point-to-point link (RFC 3021)'
        : undefined
    : undefined

  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      {/* ── Left: inputs, binary, splitter ── */}
      <div className="space-y-4">
        <div className={`${CARD} space-y-3 p-4`}>
          <label htmlFor="cidr-input" className={`${LABEL} block`}>
            IP address / CIDR prefix
          </label>
          <input
            id="cidr-input"
            type="text"
            inputMode="text"
            autoComplete="off"
            spellCheck={false}
            value={inputCidr}
            onChange={e => setInputCidr(e.target.value)}
            placeholder="192.168.1.0/24"
            aria-invalid={error ? true : undefined}
            aria-describedby="cidr-status"
            className={`w-full rounded-lg border bg-bg px-3 py-2.5 font-mono text-sm text-bright ${FOCUS} ${
              error ? 'border-red-400' : 'border-border'
            }`}
          />
          <div id="cidr-status" role="status" aria-live="polite" data-testid="cidr-status" className="min-h-[1.25rem] text-xs">
            {error ? (
              <span className="font-mono font-semibold text-bright">⚠ {error}</span>
            ) : result ? (
              <span className="text-dim">
                {result.networkAddress}/{result.prefix} is a {result.ipType.toLowerCase()} {result.ipClass.toLowerCase()} block.
              </span>
            ) : (
              <span className="text-dim">Enter an IPv4 address with a prefix, for example 10.0.0.0/16. Without a prefix, /24 is assumed.</span>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="cidr-prefix" className={LABEL}>
                Prefix length
              </label>
              <span className="font-mono text-sm text-bright">/{result ? result.prefix : '–'}</span>
            </div>
            <input
              id="cidr-prefix"
              type="range"
              min={0}
              max={32}
              step={1}
              disabled={!result}
              value={result ? result.prefix : 24}
              onChange={e => setPrefix(Number(e.target.value))}
              aria-valuetext={result ? `/${result.prefix}` : undefined}
              className={`mt-2 w-full disabled:opacity-40 ${FOCUS}`}
            />
            <div role="group" aria-label="Common prefixes" className="mt-2 flex flex-wrap gap-1.5">
              {COMMON_PREFIXES.map(p => (
                <button
                  key={p}
                  type="button"
                  disabled={!result}
                  aria-pressed={result?.prefix === p}
                  aria-label={`Set prefix to ${p}`}
                  onClick={() => setPrefix(p)}
                  className={`rounded-md border px-2 py-1 font-mono text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${FOCUS} ${
                    result?.prefix === p
                      ? 'border-accent bg-accent/10 text-bright'
                      : 'border-border text-dim hover:border-accent hover:text-bright'
                  }`}
                >
                  /{p}
                </button>
              ))}
            </div>
          </div>

          <div role="group" aria-label="Presets" className="flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-3">
            <span className="text-[11px] text-dim">Presets</span>
            {PRESET_CIDRS.map(preset => (
              <button
                key={preset}
                type="button"
                onClick={() => setInputCidr(preset)}
                aria-pressed={inputCidr === preset}
                className={`rounded-md border px-2 py-1 font-mono text-xs transition-colors ${FOCUS} ${
                  inputCidr === preset
                    ? 'border-accent bg-accent/10 text-bright'
                    : 'border-border text-dim hover:border-accent hover:text-bright'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        {result && (
          <div className={`${CARD} space-y-3 p-4`}>
            <div className="flex items-center justify-between">
              <h3 className={LABEL}>Binary view</h3>
              <span className="text-[11px] text-dim">
                <span className="font-bold text-accent">{result.prefix}</span> network bits, {32 - result.prefix} host bits
              </span>
            </div>
            <div className="space-y-2 overflow-x-auto">
              <BitRow label="Address" bits={ipBits} prefix={result.prefix} />
              <BitRow label="Mask" bits={maskBits} prefix={result.prefix} />
            </div>
          </div>
        )}

        {result && (
          <div className={`${CARD} space-y-3 p-4`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className={LABEL}>Subnet splitter</h3>
              <div className="flex items-center gap-2">
                <label htmlFor="cidr-split" className="text-xs text-dim">
                  Split into
                </label>
                <select
                  id="cidr-split"
                  value={activeSplit}
                  onChange={e => setSplitPrefix(e.target.value === '' ? null : Number(e.target.value))}
                  disabled={splitOptions.length === 0}
                  className={`rounded-lg border border-border bg-bg px-2 py-1.5 font-mono text-xs text-bright ${FOCUS}`}
                >
                  <option value="">Choose prefix</option>
                  {splitOptions.map(p => (
                    <option key={p} value={p}>
                      /{p} ({(2 ** (p - result.prefix)).toLocaleString('en-US')} subnets)
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {splitOptions.length === 0 && <p className="text-xs text-dim">A /32 cannot be split further.</p>}
            {split && (
              <div data-testid="cidr-split-list">
                <div className="mb-2 flex items-center justify-between">
                  <p role="status" className="text-xs text-dim">
                    {split.total > SPLIT_LIMIT
                      ? `Showing the first ${SPLIT_LIMIT} of ${split.total.toLocaleString('en-US')} subnets.`
                      : `${split.total.toLocaleString('en-US')} subnets.`}
                  </p>
                  <Copy text={split.slices.map(s => s.cidr).join('\n')} what="subnet list" />
                </div>
                <ul className="max-h-72 space-y-1 overflow-y-auto pr-1">
                  {split.slices.map(s => (
                    <li key={s.cidr} className="flex items-center justify-between gap-2 rounded-md border border-border/60 bg-bg px-2.5 py-1.5">
                      <div className="min-w-0 font-mono text-xs">
                        <span className="font-semibold text-bright">{s.cidr}</span>
                        <span className="ml-2 break-all text-dim">{`${s.firstUsable} – ${s.lastUsable}`}</span>
                      </div>
                      <Copy text={s.cidr} what={`subnet ${s.cidr}`} />
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── Right: sticky results ── */}
      <div className="lg:sticky lg:top-20">
        {result ? (
          <div className={`${CARD} space-y-3 p-4`} data-testid="cidr-results">
            <div className="flex items-center justify-between">
              <h3 className={LABEL}>Results</h3>
              <Copy text={summary} what="all results" />
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <ValueCard label="Network address" value={result.networkAddress} hint={`/${result.prefix}`} />
              <ValueCard label="Broadcast address" value={result.broadcastAddress} />
              <ValueCard label="First usable host" value={result.firstUsableIp} />
              <ValueCard label="Last usable host" value={result.lastUsableIp} />
              <ValueCard label="Subnet mask" value={result.netmask} hint={`CIDR /${result.prefix}`} />
              <ValueCard label="Wildcard mask" value={result.wildcard} hint="Inverse mask" />
              <ValueCard
                label="Usable hosts"
                value={result.usableHosts.toLocaleString('en-US')}
                hint={hostNote ?? `${result.totalHosts.toLocaleString('en-US')} total addresses`}
                copy={String(result.usableHosts)}
              />
              <ValueCard label="IP classification" value={result.ipClass} hint={`${result.ipType} scope`} />
            </div>
          </div>
        ) : (
          <div className={`${CARD} p-6 text-center text-sm text-dim`}>
            {error ? 'Fix the address above to see the network details.' : 'Results appear here.'}
          </div>
        )}
      </div>
    </div>
  )
}
