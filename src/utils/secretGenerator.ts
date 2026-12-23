export type SecretFormat = 'base64url' | 'base64' | 'hex' | 'alphanumeric' | 'api-key'

export interface SecretOptions {
  format: SecretFormat
  byteLength: number
  prefix?: string
}

export const SECRET_BYTE_OPTIONS = [16, 24, 32, 48, 64] as const
export const MAX_SECRET_COUNT = 50
const ALPHANUMERIC_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'

export function clampSecretCount(count: number): number {
  if (!Number.isFinite(count)) return 1
  return Math.max(1, Math.min(MAX_SECRET_COUNT, Math.round(count)))
}

export function clampByteLength(bytes: number): number {
  if (!Number.isFinite(bytes)) return 32
  return Math.max(8, Math.min(128, Math.round(bytes)))
}

export function secretEntropyBits(options: SecretOptions): number {
  const len = clampByteLength(options.byteLength)
  if (options.format === 'alphanumeric') {
    return Math.round(len * Math.log2(ALPHANUMERIC_CHARS.length))
  }
  return len * 8
}

function randomBytes(length: number): Uint8Array {
  const arr = new Uint8Array(length)
  globalThis.crypto.getRandomValues(arr)
  return arr
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map(b => b.toString(16).padStart(2, '0'))
    .join('')
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i])
  return btoa(binary)
}

function bytesToBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

/**
 * Generates an unbiased random string of exact length from `alphabet` using
 * rejection sampling over crypto.getRandomValues.
 */
function randomFromAlphabet(length: number, alphabet: string): string {
  const size = alphabet.length
  const maxValid = 256 - (256 % size)
  let out = ''
  while (out.length < length) {
    const chunk = randomBytes(Math.max(length - out.length, 16))
    for (let i = 0; i < chunk.length && out.length < length; i++) {
      if (chunk[i] < maxValid) out += alphabet[chunk[i] % size]
    }
  }
  return out
}

export function generateSecret(options: SecretOptions): string {
  const len = clampByteLength(options.byteLength)
  switch (options.format) {
    case 'hex':
      return bytesToHex(randomBytes(len))
    case 'base64':
      return bytesToBase64(randomBytes(len))
    case 'base64url':
      return bytesToBase64Url(randomBytes(len))
    case 'alphanumeric':
      return randomFromAlphabet(len, ALPHANUMERIC_CHARS)
    case 'api-key': {
      const prefix = (options.prefix ?? 'sk_live_').trim()
      return `${prefix}${bytesToBase64Url(randomBytes(len))}`
    }
  }
}

export function generateSecrets(options: SecretOptions, count: number): string[] {
  const total = clampSecretCount(count)
  return Array.from({ length: total }, () => generateSecret(options))
}

export function generateEnvSecrets(
  keysText: string,
  byteLength: number,
  format: Exclude<SecretFormat, 'api-key'>,
): string {
  const keys = keysText
    .split(/\r?\n|,/)
    .map(k => k.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_'))
    .filter(Boolean)
  const targetKeys = keys.length > 0 ? keys : ['JWT_SECRET', 'SESSION_SECRET', 'ENCRYPTION_KEY']
  return targetKeys
    .map(key => `${key}=${generateSecret({ format, byteLength })}`)
    .join('\n')
}
