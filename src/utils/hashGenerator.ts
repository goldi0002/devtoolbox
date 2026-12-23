export type HashAlgorithm = 'SHA-1' | 'SHA-256' | 'SHA-384' | 'SHA-512'
export type DigestFormat = 'hex' | 'HEX' | 'base64'

export const HASH_ALGORITHMS: HashAlgorithm[] = ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512']

export interface HashResult {
  algorithm: HashAlgorithm
  bytes: ArrayBuffer
  bits: number
}

const ALGORITHM_BITS: Record<HashAlgorithm, number> = {
  'SHA-1': 160,
  'SHA-256': 256,
  'SHA-384': 384,
  'SHA-512': 512,
}

export function formatDigest(bytes: ArrayBuffer, format: DigestFormat): string {
  const arr = new Uint8Array(bytes)
  if (format === 'base64') {
    let binary = ''
    for (let i = 0; i < arr.length; i++) binary += String.fromCharCode(arr[i])
    return btoa(binary)
  }
  const hex = Array.from(arr)
    .map(b => b.toString(16).padStart(2, '0'))
    .join('')
  return format === 'HEX' ? hex.toUpperCase() : hex
}

export async function computeAllHashes(data: BufferSource): Promise<HashResult[]> {
  const cryptoSubtle = globalThis.crypto?.subtle
  if (!cryptoSubtle) {
    throw new Error('Web Crypto API is unavailable in this browser context.')
  }
  const results = await Promise.all(
    HASH_ALGORITHMS.map(async algorithm => ({
      algorithm,
      bytes: await cryptoSubtle.digest(algorithm, data),
      bits: ALGORITHM_BITS[algorithm],
    })),
  )
  return results
}

export async function computeTextHashes(text: string): Promise<HashResult[]> {
  return computeAllHashes(new TextEncoder().encode(text))
}

export function normalizeChecksum(raw: string): string {
  return raw
    .trim()
    .replace(/^(sha-?(?:1|256|384|512)|md5)[:=]\s*/i, '')
    .replace(/^0x/i, '')
    .replace(/\s+/g, '')
}

/**
 * Returns the algorithm that matches the provided expected checksum (case-insensitive
 * for hex, exact for Base64), or null if none match.
 */
export function findMatchingAlgorithm(
  results: HashResult[],
  expectedRaw: string,
): HashAlgorithm | null {
  const cleaned = normalizeChecksum(expectedRaw)
  if (!cleaned) return null
  const lower = cleaned.toLowerCase()
  for (const r of results) {
    if (formatDigest(r.bytes, 'hex') === lower) return r.algorithm
    if (formatDigest(r.bytes, 'base64') === cleaned) return r.algorithm
  }
  return null
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const units = ['KB', 'MB', 'GB']
  let size = bytes / 1024
  let i = 0
  while (size >= 1024 && i < units.length - 1) {
    size /= 1024
    i++
  }
  return `${size.toFixed(size >= 10 ? 1 : 2)} ${units[i]}`
}
