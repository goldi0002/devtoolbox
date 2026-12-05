import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, Clock, FileKey2, Info, ShieldAlert, ShieldCheck, Sparkles, XCircle } from 'lucide-react'
import ToolLayout from '../../ToolLayout'
import SectionPanel from '../../ui/SectionPanel'
import {
  SAMPLE_JWT,
  SAMPLE_SECRET,
  algFamilyNote,
  buildClaimRows,
  decodeJwt,
  isHmacAlg,
  lifetimePercent,
  splitToken,
  summarizeStatus,
  verifyHmac,
  type TokenStatus,
  type VerifyOutcome,
} from '../../../utils/jwtDecoder'

// Part colours are used only as tints, dots and underlines. Text stays on theme tokens so contrast holds in every theme.
const PART = {
  header: { dot: 'bg-[#e11d48]', tint: 'bg-[#e11d48]/15 decoration-[#e11d48]', label: 'Header' },
  payload: { dot: 'bg-[#2563eb]', tint: 'bg-[#2563eb]/15 decoration-[#2563eb]', label: 'Payload' },
  signature: { dot: 'bg-[#16a34a]', tint: 'bg-[#16a34a]/15 decoration-[#16a34a]', label: 'Signature' },
} as const

const STATUS_STYLE: Record<TokenStatus, { chip: string; Icon: typeof CheckCircle2 }> = {
  valid: { chip: 'border-emerald-500/50 bg-emerald-500/10', Icon: CheckCircle2 },
  'no-expiry': { chip: 'border-amber-500/50 bg-amber-500/10', Icon: Info },
  expired: { chip: 'border-rose-500/50 bg-rose-500/10', Icon: XCircle },
  'not-yet-valid': { chip: 'border-amber-500/50 bg-amber-500/10', Icon: Clock },
}

const CHIP = 'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium text-bright'
const FOCUS = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-accent'

export default function JwtDecoder() {
  const [input, setInput] = useState('')
  const [secret, setSecret] = useState('')
  const [verify, setVerify] = useState<VerifyOutcome>('idle')
  // Null until mounted so server HTML and the first client render match.
  const [nowSec, setNowSec] = useState<number | null>(null)

  useEffect(() => {
    const tick = () => setNowSec(Math.floor(Date.now() / 1000))
    tick()
    const id = window.setInterval(tick, 15000)
    return () => window.clearInterval(id)
  }, [])

  const result = useMemo(() => decodeJwt(input), [input])
  const decoded = result.ok ? result.value : null
  const error = !result.ok && result.error.code !== 'empty' ? result.error : null
  const alg = decoded?.header.alg

  useEffect(() => {
    if (!decoded) {
      setVerify('idle')
      return
    }
    let cancelled = false
    verifyHmac(input, secret, alg).then(outcome => {
      if (!cancelled) setVerify(outcome)
    })
    return () => {
      cancelled = true
    }
  }, [decoded, input, secret, alg])

  const rows = useMemo(() => (decoded ? buildClaimRows(decoded.header, decoded.payload, nowSec) : []), [decoded, nowSec])
  const summary = decoded && nowSec !== null ? summarizeStatus(decoded.payload, nowSec) : null
  const pct = decoded && nowSec !== null ? lifetimePercent(decoded.payload, nowSec) : null
  const segments = splitToken(input)
  const showColoured = input.trim() !== '' && segments.length === 3

  const loadSample = () => {
    setInput(SAMPLE_JWT)
    setSecret(SAMPLE_SECRET)
  }

  const headerJson = decoded ? JSON.stringify(decoded.header, null, 2) : ''
  const payloadJson = decoded ? JSON.stringify(decoded.payload, null, 2) : ''

  return (
    <ToolLayout
      title="JWT Decoder & Signature Verifier"
      description="Decode, inspect, and verify JSON Web Token headers, claims, and HMAC signatures in real-time"
      tag="auth"
    >
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        {/* Left: token input */}
        <div className="space-y-4 min-w-0">
          <SectionPanel
            label="Encoded token"
            dot="bg-accent"
            action={
              <button
                type="button"
                onClick={loadSample}
                className={`inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs text-dim hover:text-bright ${FOCUS}`}
              >
                <Sparkles size={12} aria-hidden="true" />
                Load sample token
              </button>
            }
          >
            <label htmlFor="jwt-input" className="mb-1.5 block text-xs text-dim">
              Paste JWT Token
            </label>
            <textarea
              id="jwt-input"
              value={input}
              onChange={e => setInput(e.target.value)}
              className="textarea-base h-32 break-all"
              placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
              spellCheck={false}
              autoComplete="off"
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'jwt-error' : undefined}
            />

            {error && (
              <div id="jwt-error" role="alert" className="mt-3 flex items-start gap-2 rounded-lg border border-rose-500/50 bg-rose-500/10 px-3 py-2.5 text-xs text-bright">
                <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="font-medium">Cannot decode this token</p>
                  <p className="mt-0.5 text-dim">{error.message}</p>
                  <button
                    type="button"
                    onClick={loadSample}
                    className={`mt-2 rounded-md border border-border px-2 py-1 text-xs text-bright hover:bg-bg ${FOCUS}`}
                  >
                    Try a sample token
                  </button>
                </div>
              </div>
            )}

            {!input.trim() && (
              <div className="mt-3 flex items-start gap-3 rounded-lg border border-dashed border-border px-3 py-4 text-xs text-dim">
                <FileKey2 size={18} className="shrink-0 text-accent" aria-hidden="true" />
                <p>
                  Paste a JSON Web Token above, or load a sample, to see its header, claims and expiry. Everything runs in your browser.
                </p>
              </div>
            )}

            {showColoured && (
              <div className="mt-3">
                <p className="mb-1.5 text-xs text-dim">Token by part</p>
                <div
                  data-testid="jwt-coloured"
                  className="max-h-40 overflow-auto break-all rounded-lg border border-border bg-bg px-3 py-2 font-mono text-[11px] leading-relaxed text-bright"
                >
                  <span className={`underline decoration-2 underline-offset-2 ${PART.header.tint}`}>{segments[0]}</span>
                  <span className="text-dim">.</span>
                  <span className={`underline decoration-2 underline-offset-2 ${PART.payload.tint}`}>{segments[1]}</span>
                  <span className="text-dim">.</span>
                  <span className={`underline decoration-2 underline-offset-2 ${PART.signature.tint}`}>{segments[2]}</span>
                </div>
                <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-dim" aria-label="Legend">
                  {(Object.keys(PART) as (keyof typeof PART)[]).map(k => (
                    <li key={k} className="flex items-center gap-1.5">
                      <span className={`h-2.5 w-2.5 rounded-full ${PART[k].dot}`} aria-hidden="true" />
                      {PART[k].label}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </SectionPanel>

          <div className="flex items-start gap-2 rounded-xl bg-surface px-4 py-3 text-xs text-dim shadow-soft">
            <ShieldAlert size={14} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
            <p>
              Decoding is not verification. Anyone can read a token&apos;s contents; only a signature check with the right key shows it was not tampered with.
            </p>
          </div>
        </div>

        {/* Right: results */}
        <div className="space-y-4 min-w-0">
          {!decoded && (
            <div className="rounded-xl border border-dashed border-border px-4 py-10 text-center text-xs text-dim">
              Decoded header, claims and signature check will appear here.
            </div>
          )}

          {decoded && (
            <>
              <SectionPanel label="Claims summary" dot="bg-accent">
                <div aria-live="polite" className="mb-3 flex flex-wrap items-center gap-2" data-testid="jwt-status">
                  {summary ? (
                    <>
                      <span className={`${CHIP} ${STATUS_STYLE[summary.status].chip}`}>
                        {(() => {
                          const I = STATUS_STYLE[summary.status].Icon
                          return <I size={13} aria-hidden="true" />
                        })()}
                        {summary.label}
                      </span>
                      <span className="text-xs text-dim">{summary.detail}</span>
                    </>
                  ) : (
                    <span className="text-xs text-dim">Checking token times…</span>
                  )}
                </div>

                <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs text-dim">
                  <span>
                    alg: <span className="text-bright">{String(decoded.header.alg ?? '—')}</span>
                  </span>
                  <span>
                    typ: <span className="text-bright">{String(decoded.header.typ ?? '—')}</span>
                  </span>
                </div>

                {pct !== null && (
                  <div className="mb-3">
                    <div
                      className="h-1.5 w-full overflow-hidden rounded-full bg-border"
                      role="progressbar"
                      aria-label="Token lifetime elapsed"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(pct)}
                    >
                      <div className={`h-full ${pct >= 100 ? 'bg-rose-500' : 'bg-emerald-500'}`} style={{ width: `${pct}%` }} />
                    </div>
                    <p className="mt-1 text-[11px] text-dim">{pct >= 100 ? 'Lifetime over' : `${Math.round(pct)}% of lifetime elapsed`}</p>
                  </div>
                )}

                {rows.length > 0 ? (
                  <dl className="divide-y divide-border/70 text-xs">
                    {rows.map(r => (
                      <div key={r.key} className="grid grid-cols-[6.5rem_1fr] gap-x-3 py-2 sm:grid-cols-[8rem_1fr]">
                        <dt className="text-dim">{r.label}</dt>
                        <dd className="min-w-0 break-words font-mono text-bright">
                          {r.date ?? r.value}
                          {r.date && (
                            <span className="block text-[11px] text-dim">
                              {r.value}
                              {r.relative ? ` · ${r.relative}` : ''}
                            </span>
                          )}
                        </dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <p className="text-xs text-dim">No standard claims (iss, sub, aud, iat, nbf, exp) found.</p>
                )}
              </SectionPanel>

              <SectionPanel label="Header" dot={PART.header.dot} copyText={headerJson}>
                <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words font-mono text-xs text-bright">{headerJson}</pre>
              </SectionPanel>

              <SectionPanel label="Payload" dot={PART.payload.dot} copyText={payloadJson}>
                <pre className="max-h-96 overflow-auto whitespace-pre-wrap break-words font-mono text-xs text-bright">{payloadJson}</pre>
              </SectionPanel>
            </>
          )}
        </div>
      </div>

      {decoded && (
        <div className="mt-4">
          <SectionPanel label="Signature & Client-Side Verification" dot={PART.signature.dot} copyText={decoded.signature}>
            <p className="mb-3 max-h-24 overflow-auto break-all font-mono text-xs text-dim">{decoded.signature || '(empty signature)'}</p>

            <div className="space-y-2 border-t border-border pt-3">
              <label htmlFor="jwt-secret" className="block text-xs text-dim">
                Verify Signature (HMAC Secret Key)
              </label>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  id="jwt-secret"
                  type="text"
                  value={secret}
                  onChange={e => setSecret(e.target.value)}
                  placeholder="Enter secret key (e.g. your-256-bit-secret)"
                  className="input-base min-w-0 flex-1 text-xs"
                  autoComplete="off"
                  spellCheck={false}
                  disabled={!isHmacAlg(alg)}
                />
                <div aria-live="polite" className="min-h-[1.75rem]">
                  {verify === 'valid' && (
                    <span className={`${CHIP} border-emerald-500/50 bg-emerald-500/10`}>
                      <ShieldCheck size={13} aria-hidden="true" /> ✓ Signature Verified
                    </span>
                  )}
                  {verify === 'invalid' && (
                    <span className={`${CHIP} border-rose-500/50 bg-rose-500/10`}>
                      <XCircle size={13} aria-hidden="true" /> ✕ Invalid Signature
                    </span>
                  )}
                </div>
              </div>
              <p className="text-xs text-dim" data-testid="jwt-alg-note">
                {algFamilyNote(alg)}
              </p>
              <p className="text-[11px] text-dim">
                Verification runs 100% locally using the Web Crypto API. Your secret never leaves your browser.
              </p>
            </div>
          </SectionPanel>
        </div>
      )}
    </ToolLayout>
  )
}
