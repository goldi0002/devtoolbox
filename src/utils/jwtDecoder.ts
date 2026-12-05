// Pure helpers for the JWT Decoder tool. Decoding is NOT verification.

export type JwtErrorCode = 'empty' | 'segments' | 'base64' | 'json' | 'not-object'
export type JwtPartName = 'header' | 'payload' | 'signature'

export interface JwtError {
  code: JwtErrorCode
  part?: JwtPartName
  message: string
}

export interface DecodedJwt {
  header: Record<string, unknown>
  payload: Record<string, unknown>
  signature: string
  segments: [string, string, string]
}

export type JwtDecodeResult = { ok: true; value: DecodedJwt } | { ok: false; error: JwtError }

export const SAMPLE_JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJodHRwczovL2F1dGguZXhhbXBsZS5jb20iLCJzdWIiOiJ1c2VyXzEyMyIsImF1ZCI6InRvb2xib3g0ZGV2cyIsIm5hbWUiOiJBbGljZSBTbWl0aCIsImVtYWlsIjoiYWxpY2VAZXhhbXBsZS5jb20iLCJyb2xlIjoiYWRtaW4iLCJpYXQiOjE3MDAwMDAwMDAsIm5iZiI6MTcwMDAwMDAwMCwiZXhwIjo5OTk5OTk5OTk5fQ.F852NGeeGgRbEQ2PEp5Ioeaip0GdtY1-DR29Zaa5RGA'
export const SAMPLE_SECRET = 'your-256-bit-secret'

const BASE64URL = /^[A-Za-z0-9_-]*$/

/** Decodes a base64url segment to a UTF-8 string. Throws on invalid input. */
export function decodeSegment(segment: string): string {
  if (!BASE64URL.test(segment) || segment.length % 4 === 1) throw new Error('bad base64url')
  const b64 = segment.replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4))
  const bytes = Uint8Array.from(bin, c => c.charCodeAt(0))
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return bin // not valid UTF-8: fall back to Latin-1
  }
}

export function splitToken(token: string): string[] {
  return token.trim().split('.')
}

function decodeJsonPart(segment: string, part: 'header' | 'payload'): { value?: Record<string, unknown>; error?: JwtError } {
  let text: string
  try {
    text = decodeSegment(segment)
  } catch {
    return { error: { code: 'base64', part, message: `The ${part} is not valid Base64URL. Only A-Z, a-z, 0-9, "-" and "_" are allowed.` } }
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return { error: { code: 'json', part, message: `The ${part} decoded, but it is not valid JSON.` } }
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return { error: { code: 'not-object', part, message: `The ${part} must be a JSON object.` } }
  }
  return { value: parsed as Record<string, unknown> }
}

export function decodeJwt(token: string): JwtDecodeResult {
  const trimmed = token.trim()
  if (!trimmed) return { ok: false, error: { code: 'empty', message: 'Paste a token to decode it.' } }
  const parts = splitToken(trimmed)
  if (parts.length !== 3) {
    return {
      ok: false,
      error: {
        code: 'segments',
        message: `A JWT has 3 segments separated by dots (header.payload.signature), but this has ${parts.length}.`,
      },
    }
  }
  const header = decodeJsonPart(parts[0], 'header')
  if (header.error) return { ok: false, error: header.error }
  const payload = decodeJsonPart(parts[1], 'payload')
  if (payload.error) return { ok: false, error: payload.error }
  if (!BASE64URL.test(parts[2])) {
    return { ok: false, error: { code: 'base64', part: 'signature', message: 'The signature is not valid Base64URL.' } }
  }
  return {
    ok: true,
    value: { header: header.value!, payload: payload.value!, signature: parts[2], segments: [parts[0], parts[1], parts[2]] },
  }
}

// ── Time handling ─────────────────────────────────────────────────────────

export type TokenStatus = 'valid' | 'expired' | 'not-yet-valid' | 'no-expiry'

function num(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null
}

export function getTokenStatus(payload: Record<string, unknown>, nowSec: number): TokenStatus {
  const exp = num(payload.exp)
  const nbf = num(payload.nbf)
  if (exp !== null && nowSec >= exp) return 'expired'
  if (nbf !== null && nowSec < nbf) return 'not-yet-valid'
  if (exp === null) return 'no-expiry'
  return 'valid'
}

function plural(n: number, unit: string): string {
  return `${n} ${unit}${n === 1 ? '' : 's'}`
}

/** "in 2 h", "3 days ago", "just now". */
export function formatRelative(targetSec: number, nowSec: number): string {
  const diff = Math.round(targetSec - nowSec)
  const abs = Math.abs(diff)
  if (abs < 5) return 'just now'
  let text: string
  if (abs < 60) text = plural(abs, 'second')
  else if (abs < 3600) text = plural(Math.floor(abs / 60), 'minute')
  else if (abs < 86400) {
    const h = Math.floor(abs / 3600)
    const m = Math.floor((abs % 3600) / 60)
    text = m > 0 && h < 6 ? `${h} h ${m} min` : `${h} h`
  } else if (abs < 86400 * 365) text = plural(Math.floor(abs / 86400), 'day')
  else text = plural(Math.floor(abs / (86400 * 365)), 'year')
  return diff > 0 ? `in ${text}` : `${text} ago`
}

export function formatUtc(sec: number): string {
  const d = new Date(sec * 1000)
  if (Number.isNaN(d.getTime())) return 'Out of range'
  return d.toISOString().replace('T', ' ').replace(/\.\d+Z$/, ' UTC')
}

export interface StatusSummary {
  status: TokenStatus
  label: string
  detail: string
}

export function summarizeStatus(payload: Record<string, unknown>, nowSec: number): StatusSummary {
  const status = getTokenStatus(payload, nowSec)
  const exp = num(payload.exp)
  const nbf = num(payload.nbf)
  switch (status) {
    case 'expired':
      return { status, label: 'Expired', detail: `Expired ${formatRelative(exp!, nowSec)}` }
    case 'not-yet-valid':
      return { status, label: 'Not yet valid', detail: `Becomes valid ${formatRelative(nbf!, nowSec)}` }
    case 'valid':
      return { status, label: 'Within valid window', detail: `Expires ${formatRelative(exp!, nowSec)}` }
    default:
      return { status, label: 'No expiry', detail: 'This token has no exp claim' }
  }
}

export interface ClaimRow {
  key: string
  label: string
  value: string
  /** Human date for time claims */
  date?: string
  /** Relative time, filled once the current time is known */
  relative?: string
}

export function formatAudience(aud: unknown): string | null {
  if (typeof aud === 'string') return aud
  if (Array.isArray(aud) && aud.length > 0) return aud.map(String).join(', ')
  return null
}

/** Rows for the summary table. `nowSec` is null before mount so output is deterministic. */
export function buildClaimRows(header: Record<string, unknown>, payload: Record<string, unknown>, nowSec: number | null): ClaimRow[] {
  const rows: ClaimRow[] = []
  const text = (key: string, label: string, v: unknown) => {
    if (typeof v === 'string' && v) rows.push({ key, label, value: v })
  }
  if (header.alg !== undefined) rows.push({ key: 'alg', label: 'Algorithm', value: String(header.alg) })
  if (header.typ !== undefined) rows.push({ key: 'typ', label: 'Type', value: String(header.typ) })
  text('iss', 'Issuer', payload.iss)
  text('sub', 'Subject', payload.sub)
  const aud = formatAudience(payload.aud)
  if (aud) rows.push({ key: 'aud', label: 'Audience', value: aud })
  const time = (key: string, label: string, v: unknown) => {
    const n = num(v)
    if (n === null) return
    rows.push({
      key,
      label,
      value: String(n),
      date: formatUtc(n),
      relative: nowSec === null ? undefined : formatRelative(n, nowSec),
    })
  }
  time('iat', 'Issued at', payload.iat)
  time('nbf', 'Not before', payload.nbf)
  time('exp', 'Expires', payload.exp)
  return rows
}

/** 0-100 share of the lifetime (iat to exp) that has elapsed, or null if not computable. */
export function lifetimePercent(payload: Record<string, unknown>, nowSec: number): number | null {
  const iat = num(payload.iat)
  const exp = num(payload.exp)
  if (iat === null || exp === null || exp <= iat) return null
  return Math.min(100, Math.max(0, ((nowSec - iat) / (exp - iat)) * 100))
}

// ── HMAC verification ────────────────────────────────────────────────────

export type VerifyOutcome = 'valid' | 'invalid' | 'unsupported' | 'idle'

const HASH: Record<string, string> = { HS256: 'SHA-256', HS384: 'SHA-384', HS512: 'SHA-512' }

export function isHmacAlg(alg: unknown): boolean {
  return typeof alg === 'string' && alg in HASH
}

export function algFamilyNote(alg: unknown): string {
  if (typeof alg !== 'string' || !alg) return 'No "alg" in the header, so the signature cannot be checked.'
  if (alg === 'none') return 'This token is unsigned (alg "none"). There is no signature to verify.'
  if (isHmacAlg(alg)) return `${alg} uses a shared secret and can be verified here.`
  return `${alg} uses a public/private key pair. Only HS256, HS384 and HS512 can be verified in this tool.`
}

export async function verifyHmac(token: string, secret: string, alg: unknown): Promise<VerifyOutcome> {
  if (!secret) return 'idle'
  if (!isHmacAlg(alg)) return 'unsupported'
  try {
    const parts = splitToken(token)
    if (parts.length !== 3) return 'invalid'
    const enc = new TextEncoder()
    const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: HASH[alg as string] }, false, ['verify'])
    const b64 = parts[2].replace(/-/g, '+').replace(/_/g, '/')
    const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4))
    const sig = Uint8Array.from(bin, c => c.charCodeAt(0))
    const ok = await crypto.subtle.verify('HMAC', key, sig, enc.encode(`${parts[0]}.${parts[1]}`))
    return ok ? 'valid' : 'invalid'
  } catch {
    return 'invalid'
  }
}
