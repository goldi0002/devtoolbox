/** Pure helpers for the Hash Generator: digests via Web Crypto, output formats and expected-hash comparison. */
import { bytesToHex } from './encoding'

export const HASH_ALGORITHMS = [
  { id: 'SHA-1', label: 'SHA-1', bits: 160, note: 'Legacy. Fine for checksums, not for security.' },
  { id: 'SHA-256', label: 'SHA-256', bits: 256, note: 'The common default.' },
  { id: 'SHA-384', label: 'SHA-384', bits: 384, note: '' },
  { id: 'SHA-512', label: 'SHA-512', bits: 512, note: '' },
] as const

export type HashAlgorithm = (typeof HASH_ALGORITHMS)[number]['id']
export type DigestFormat = 'hex' | 'HEX' | 'base64'
export type DigestMap = Record<HashAlgorithm, string>

export const DIGEST_FORMATS: ReadonlyArray<{ value: DigestFormat; label: string }> = [
  { value: 'hex', label: 'hex' },
  { value: 'HEX', label: 'HEX' },
  { value: 'base64', label: 'Base64' },
]

/** Largest file the tool hashes. Web Crypto digests need the whole file in memory. */
export const MAX_FILE_BYTES = 256 * 1024 * 1024
export const MAX_FILE_MESSAGE = 'This file is over 256 MB. Hashing happens in your browser memory, so pick a smaller file.'

export function requireSubtle(): SubtleCrypto {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('Web Crypto is unavailable. Hashing needs a secure (HTTPS) context.')
  }
  return crypto.subtle
}

/** Computes every supported digest of the bytes, as lowercase hex. */
export async function digestAll(data: BufferSource): Promise<DigestMap> {
  const subtle = requireSubtle()
  const entries = await Promise.all(
    HASH_ALGORITHMS.map(async a => [a.id, bytesToHex(await subtle.digest(a.id, data))] as const),
  )
  return Object.fromEntries(entries) as DigestMap
}

export function hexToBase64(hex: string): string {
  let binary = ''
  for (let i = 0; i < hex.length; i += 2) binary += String.fromCharCode(parseInt(hex.slice(i, i + 2), 16))
  return btoa(binary)
}

export function formatDigest(hex: string, format: DigestFormat): string {
  if (format === 'HEX') return hex.toUpperCase()
  if (format === 'base64') return hexToBase64(hex)
  return hex.toLowerCase()
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(2)} MB`
  return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`
}

export function formatDuration(ms: number): string {
  if (ms < 1) return '<1 ms'
  if (ms < 1000) return `${Math.round(ms)} ms`
  return `${(ms / 1000).toFixed(2)} s`
}

/** One line per algorithm, for "Copy all". */
export function digestsToText(digests: DigestMap, format: DigestFormat): string {
  return HASH_ALGORITHMS.map(a => `${a.label}: ${formatDigest(digests[a.id], format)}`).join('\n')
}

/** Cleans a pasted checksum: trims, drops "sha256:" style prefixes, "0x", a trailing filename, and colons between bytes. */
export function normalizeExpected(raw: string): string {
  let s = raw.trim().replace(/^(sha-?(1|256|384|512))\s*[:=]\s*/i, '')
  const parts = s.split(/\s+/)
  // "hash  filename" lines from sha256sum: keep the first token.
  if (parts.length === 2 && /^[0-9a-f]{32,}$/i.test(parts[0])) s = parts[0]
  s = s.replace(/^0x/i, '')
  if (/^([0-9a-f]{2}:)+[0-9a-f]{2}$/i.test(s)) s = s.replace(/:/g, '')
  return s
}

export type CompareResult =
  | { status: 'empty' }
  | { status: 'match'; algorithm: HashAlgorithm }
  | { status: 'mismatch'; likely: HashAlgorithm | null; message: string }

/** Compares an expected checksum (hex, any case, or Base64) with every computed digest. */
export function compareExpected(raw: string, digests: DigestMap | null): CompareResult {
  const expected = normalizeExpected(raw)
  if (!expected) return { status: 'empty' }
  if (!digests) return { status: 'mismatch', likely: null, message: 'Add input first, then the comparison runs.' }
  for (const a of HASH_ALGORITHMS) {
    const hex = digests[a.id]
    if (expected.toLowerCase() === hex || expected === hexToBase64(hex)) return { status: 'match', algorithm: a.id }
  }
  const byLength = HASH_ALGORITHMS.find(a => expected.length === a.bits / 4 && /^[0-9a-f]+$/i.test(expected))
  if (byLength) {
    return { status: 'mismatch', likely: byLength.id, message: `Looks like a ${byLength.label} hash, but it differs from the computed one.` }
  }
  return { status: 'mismatch', likely: null, message: 'No computed digest matches, and the length is not a standard SHA length.' }
}
