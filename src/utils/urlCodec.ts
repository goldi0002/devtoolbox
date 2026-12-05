/** Pure helpers behind the URL Encoder / Decoder tool. */

export type UrlMode = 'encode' | 'decode'
/** component = encodeURIComponent, full = encodeURI. */
export type UrlScope = 'component' | 'full'

export interface UrlOptions {
  mode: UrlMode
  text: string
  scope: UrlScope
  /** Form encoding (application/x-www-form-urlencoded): a space is "+" and "+" means a space. */
  plusAsSpace: boolean
}

/** A piece of the output; `changed` marks text that was escaped (encode) or decoded (decode). */
export interface UrlSegment {
  text: string
  changed: boolean
}

export type UrlResult =
  | { kind: 'empty' }
  | {
      kind: 'ok'
      output: string
      segments: UrlSegment[]
      /** Characters of the input that were escaped (encode) or decoded (decode). */
      changedChars: number
      /** Number of %XX byte escapes in the output (encode) or in the input (decode). */
      percentSequences: number
    }
  | { kind: 'error'; title: string; message: string; offset: number; sequence: string }

const HEX2 = /^[0-9A-Fa-f]{2}$/

function encodeCodePoint(ch: string, scope: UrlScope, plusAsSpace: boolean): string {
  if (plusAsSpace) {
    if (ch === ' ') return '+'
    if (ch === '+') return '%2B'
  }
  return scope === 'component' ? encodeURIComponent(ch) : encodeURI(ch)
}

function findLoneSurrogate(text: string): number {
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    if (c >= 0xd800 && c <= 0xdbff) {
      const next = text.charCodeAt(i + 1)
      if (next >= 0xdc00 && next <= 0xdfff) i++
      else return i
    } else if (c >= 0xdc00 && c <= 0xdfff) {
      return i
    }
  }
  return -1
}

function pushSegment(segments: UrlSegment[], text: string, changed: boolean) {
  const last = segments[segments.length - 1]
  if (last && last.changed === changed) last.text += text
  else segments.push({ text, changed })
}

export function encodeUrlText(text: string, scope: UrlScope, plusAsSpace: boolean): UrlResult {
  const lone = findLoneSurrogate(text)
  if (lone >= 0) {
    const code = text.charCodeAt(lone).toString(16).toUpperCase()
    return {
      kind: 'error',
      title: 'Cannot encode this text',
      message: `The character at offset ${lone} is half of a surrogate pair (U+${code}) and has no valid UTF-8 form. Remove it or replace it with a complete character.`,
      offset: lone,
      sequence: text[lone],
    }
  }
  const segments: UrlSegment[] = []
  let changedChars = 0
  let percentSequences = 0
  let output = ''
  for (const ch of text) {
    const out = encodeCodePoint(ch, scope, plusAsSpace)
    const changed = out !== ch
    if (changed) {
      changedChars++
      percentSequences += (out.match(/%/g) ?? []).length
    }
    output += out
    pushSegment(segments, out, changed)
  }
  return { kind: 'ok', output, segments, changedChars, percentSequences }
}

export function decodeUrlText(text: string, plusAsSpace: boolean): UrlResult {
  // Every "%" must start a complete %XX escape.
  for (let i = 0; i < text.length; i++) {
    if (text[i] !== '%') continue
    if (!HEX2.test(text.slice(i + 1, i + 3))) {
      const sequence = text.slice(i, i + 3)
      return {
        kind: 'error',
        title: 'Malformed percent sequence',
        message: `"${sequence}" at offset ${i} is not a valid escape. Every % must be followed by two hex digits (0-9, A-F), like %20. If the % is a literal character, write it as %25.`,
        offset: i,
        sequence,
      }
    }
  }

  const segments: UrlSegment[] = []
  const decoder = new TextDecoder('utf-8', { fatal: true })
  const runs = /(?:%[0-9A-Fa-f]{2})+/g
  let output = ''
  let changedChars = 0
  let percentSequences = 0
  let cursor = 0

  const literal = (chunk: string) => {
    if (!chunk) return
    if (!plusAsSpace) {
      output += chunk
      pushSegment(segments, chunk, false)
      return
    }
    for (const ch of chunk) {
      if (ch === '+') {
        output += ' '
        changedChars++
        pushSegment(segments, ' ', true)
      } else {
        output += ch
        pushSegment(segments, ch, false)
      }
    }
  }

  for (const match of text.matchAll(runs)) {
    const start = match.index ?? 0
    literal(text.slice(cursor, start))
    const run = match[0]
    const bytes = new Uint8Array(run.length / 3)
    for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(run.slice(i * 3 + 1, i * 3 + 3), 16)
    let decoded: string
    try {
      decoded = decoder.decode(bytes)
    } catch {
      return {
        kind: 'error',
        title: 'Not valid UTF-8',
        message: `The escapes "${run}" at offset ${start} do not form valid UTF-8 text. The sequence is cut short or contains a byte that no character uses. Check that nothing was truncated or encoded with a different charset.`,
        offset: start,
        sequence: run,
      }
    }
    output += decoded
    changedChars += decoded.length
    percentSequences += bytes.length
    pushSegment(segments, decoded, true)
    cursor = start + run.length
  }
  literal(text.slice(cursor))
  return { kind: 'ok', output, segments, changedChars, percentSequences }
}

export function convertUrl({ mode, text, scope, plusAsSpace }: UrlOptions): UrlResult {
  if (!text) return { kind: 'empty' }
  return mode === 'encode' ? encodeUrlText(text, scope, plusAsSpace) : decodeUrlText(text, plusAsSpace)
}

/** True when the text already contains at least one valid %XX escape. */
export function looksPercentEncoded(text: string): boolean {
  return /%[0-9A-Fa-f]{2}/.test(text)
}

/** True when decoded output still contains escapes, which usually means it was encoded twice. */
export function looksDoubleEncoded(decoded: string): boolean {
  return /%[0-9A-Fa-f]{2}/.test(decoded)
}

export function formatSignedPercent(from: number, to: number): string {
  if (from === 0) return '0%'
  const pct = Math.round(((to - from) / from) * 100)
  return `${pct > 0 ? '+' : ''}${pct}%`
}

export const URL_EXAMPLES: ReadonlyArray<{
  id: string
  label: string
  mode: UrlMode
  scope: UrlScope
  plusAsSpace: boolean
  text: string
}> = [
  { id: 'query', label: 'Query value', mode: 'encode', scope: 'component', plusAsSpace: false, text: 'name=John Doe&city=São Paulo' },
  { id: 'url', label: 'Web address', mode: 'encode', scope: 'full', plusAsSpace: false, text: 'https://example.com/search?q=hello world&lang=en&tag=c# developer' },
  { id: 'unicode', label: 'Unicode', mode: 'encode', scope: 'component', plusAsSpace: false, text: 'Héllo, Wörld! 日本語 🚀' },
  { id: 'form', label: 'Form data', mode: 'decode', scope: 'component', plusAsSpace: true, text: 'q=hello+world&tag=c%23+developer&price=%E2%82%AC5%2B' },
]
