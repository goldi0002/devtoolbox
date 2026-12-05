/** Pure Base64 helpers behind the Base64 tool: UTF-8 safe, strict validation, base64url, file sniffing. */

export interface EncodeOptions {
  /** Use the URL and filename safe alphabet (`-` and `_`). */
  urlSafe: boolean
  /** Append `=` padding. */
  padding: boolean
}

export function bytesToBase64(bytes: Uint8Array, { urlSafe, padding }: EncodeOptions): string {
  const parts: string[] = []
  // Chunked so that String.fromCharCode never receives a huge argument list.
  const chunk = 0x6000
  for (let i = 0; i < bytes.length; i += chunk) {
    parts.push(String.fromCharCode(...bytes.subarray(i, i + chunk)))
  }
  let out = btoa(parts.join(''))
  if (urlSafe) out = out.replace(/\+/g, '-').replace(/\//g, '_')
  if (!padding) out = out.replace(/=+$/, '')
  return out
}

export function utf8Encode(text: string): Uint8Array {
  return new TextEncoder().encode(text)
}

export function encodeText(text: string, options: EncodeOptions): string {
  return bytesToBase64(utf8Encode(text), options)
}

export type Base64Parse =
  | { ok: true; bytes: Uint8Array; mime?: string }
  | { ok: false; message: string }

const DATA_URI_PREFIX = /^data:([^;,]*)((?:;[^;,]*)*),/i

/** Removes whitespace and an optional `data:...;base64,` prefix. */
export function normalizeBase64Input(input: string): { payload: string; mime?: string } {
  let text = input.trim()
  let mime: string | undefined
  const match = DATA_URI_PREFIX.exec(text)
  if (match) {
    mime = match[1] || undefined
    text = text.slice(match[0].length)
  }
  return { payload: text.replace(/\s+/g, ''), mime }
}

/** Accepts the standard and URL-safe alphabets, with or without padding. Explains what is wrong when invalid. */
export function parseBase64(input: string): Base64Parse {
  const { payload, mime } = normalizeBase64Input(input)
  if (!payload) return { ok: false, message: 'Nothing to decode.' }

  const firstPad = payload.indexOf('=')
  const body = firstPad === -1 ? payload : payload.slice(0, firstPad)
  const pad = firstPad === -1 ? '' : payload.slice(firstPad)

  const illegal = /[^A-Za-z0-9+/_-]/.exec(body)
  if (illegal) {
    return {
      ok: false,
      message: `Illegal character "${illegal[0]}" at position ${illegal.index + 1}. Base64 uses only A-Z, a-z, 0-9, + and / (or - and _ for URL-safe).`,
    }
  }
  if (/[^=]/.test(pad)) {
    return { ok: false, message: `Padding "=" must only appear at the end, but data continues after position ${firstPad + 1}.` }
  }
  if (pad.length > 2) {
    return { ok: false, message: 'Too much padding: at most two "=" characters are allowed at the end.' }
  }
  if (/[+/]/.test(body) && /[-_]/.test(body)) {
    return { ok: false, message: 'Mixed alphabets: the input uses both + / and - _ characters.' }
  }
  if (body.length % 4 === 1) {
    return {
      ok: false,
      message: `Invalid length: ${body.length} data characters cannot be Base64 (one character is missing or extra).`,
    }
  }
  if (pad && (body.length + pad.length) % 4 !== 0) {
    return { ok: false, message: 'Padding does not match the length: the total length must be a multiple of 4.' }
  }

  const standard = body.replace(/-/g, '+').replace(/_/g, '/')
  const binary = atob(standard + '='.repeat((4 - (standard.length % 4)) % 4))
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return { ok: true, bytes, mime }
}

/** Returns the text when the bytes are valid UTF-8, otherwise null (binary payload). */
export function bytesToUtf8(bytes: Uint8Array): string | null {
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
    // Control characters other than whitespace mean this is not meant to be read as text.
    // eslint-disable-next-line no-control-regex
    return /[\u0000-\u0008\u000e-\u001f]/.test(text) ? null : text
  } catch {
    return null
  }
}

/** True when the text plausibly is Base64 rather than prose, used for the "switch to Decode" hint. */
export function looksLikeBase64(text: string): boolean {
  const { payload } = normalizeBase64Input(text)
  if (payload.length < 8 || payload.length % 4 !== 0) return false
  if (!/^[A-Za-z0-9+/_-]+={0,2}$/.test(payload)) return false
  return parseBase64(payload).ok
}

export interface FileKind {
  mime: string
  ext: string
}

/** Recognises common binary formats from their magic bytes. */
export function sniffFileKind(bytes: Uint8Array): FileKind {
  const starts = (...sig: number[]) => sig.every((b, i) => bytes[i] === b)
  if (starts(0x89, 0x50, 0x4e, 0x47)) return { mime: 'image/png', ext: 'png' }
  if (starts(0xff, 0xd8, 0xff)) return { mime: 'image/jpeg', ext: 'jpg' }
  if (starts(0x47, 0x49, 0x46, 0x38)) return { mime: 'image/gif', ext: 'gif' }
  if (starts(0x25, 0x50, 0x44, 0x46)) return { mime: 'application/pdf', ext: 'pdf' }
  if (starts(0x50, 0x4b, 0x03, 0x04)) return { mime: 'application/zip', ext: 'zip' }
  if (starts(0x1f, 0x8b)) return { mime: 'application/gzip', ext: 'gz' }
  if (starts(0x52, 0x49, 0x46, 0x46) && bytes[8] === 0x57 && bytes[9] === 0x45) return { mime: 'image/webp', ext: 'webp' }
  return { mime: 'application/octet-stream', ext: 'bin' }
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / (1024 * 1024)).toFixed(2)} MB`
}

/** Size change from input to output as a signed percentage, e.g. "+33%". */
export function formatSizeChange(inBytes: number, outBytes: number): string {
  if (inBytes === 0) return '0%'
  const pct = Math.round((outBytes / inBytes - 1) * 100)
  return `${pct > 0 ? '+' : ''}${pct}%`
}

export const MAX_FILE_BYTES = 5 * 1024 * 1024

export type Base64Mode = 'encode' | 'decode'

export type ConversionResult =
  | { kind: 'empty' }
  | { kind: 'error'; message: string }
  | {
      kind: 'ok'
      /** Text shown and copied. For binary decode results this is a short description. */
      output: string
      /** Decoded bytes when the payload is binary (not valid UTF-8 text). */
      binary?: { bytes: Uint8Array; file: FileKind }
      inBytes: number
      outBytes: number
    }

export interface ConversionInput {
  mode: Base64Mode
  text: string
  /** Raw bytes of a chosen file; only used when encoding. */
  fileBytes?: Uint8Array
  options: EncodeOptions
  dataUri: boolean
  /** MIME type for the Data URI wrapper. */
  mime?: string
}

export function convertBase64({ mode, text, fileBytes, options, dataUri, mime }: ConversionInput): ConversionResult {
  if (mode === 'encode') {
    const bytes = fileBytes ?? utf8Encode(text)
    if (bytes.length === 0) return { kind: 'empty' }
    let out = bytesToBase64(bytes, options)
    if (dataUri) out = `data:${mime || 'text/plain'};base64,${out}`
    return { kind: 'ok', output: out, inBytes: bytes.length, outBytes: out.length }
  }
  if (!text.trim()) return { kind: 'empty' }
  const parsed = parseBase64(text)
  if (!parsed.ok) return { kind: 'error', message: parsed.message }
  const inBytes = normalizeBase64Input(text).payload.length
  const decoded = bytesToUtf8(parsed.bytes)
  if (decoded !== null) return { kind: 'ok', output: decoded, inBytes, outBytes: parsed.bytes.length }
  const sniffed = sniffFileKind(parsed.bytes)
  const file = sniffed.ext === 'bin' && parsed.mime ? { mime: parsed.mime, ext: 'bin' } : sniffed
  return {
    kind: 'ok',
    output: `Binary data: ${formatBytes(parsed.bytes.length)} (${file.mime}). Use "Download file" to save it.`,
    binary: { bytes: parsed.bytes, file },
    inBytes,
    outBytes: parsed.bytes.length,
  }
}
