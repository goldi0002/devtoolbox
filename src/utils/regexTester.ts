/** Pure helpers for the Regex Tester tool. */

export const MAX_MATCHES = 500

export interface RegexMatch {
  value: string
  index: number
  end: number
  /** Positional capture groups (1..n); undefined when the group did not participate. */
  captures: (string | undefined)[]
  /** Named capture groups, or null when the pattern has none. */
  groups: Record<string, string | undefined> | null
}

export interface RegexFlag {
  key: string
  label: string
  desc: string
}

export const REGEX_FLAGS: RegexFlag[] = [
  { key: 'g', label: 'global', desc: 'Find all matches, not just the first' },
  { key: 'i', label: 'insensitive', desc: 'Ignore upper and lower case' },
  { key: 'm', label: 'multiline', desc: '^ and $ match at each line' },
  { key: 's', label: 'dotAll', desc: '. also matches newlines' },
]

export const CHEAT_SHEET: { token: string; desc: string }[] = [
  { token: '.', desc: 'Any character (except newline)' },
  { token: '\\d  \\w  \\s', desc: 'Digit, word character, whitespace' },
  { token: '\\D  \\W  \\S', desc: 'Not a digit, word character, whitespace' },
  { token: '^  $', desc: 'Start / end of string (or line with m)' },
  { token: '\\b', desc: 'Word boundary' },
  { token: '[abc]  [^abc]', desc: 'Any of / none of these characters' },
  { token: '[a-z]', desc: 'Character range' },
  { token: '*  +  ?', desc: '0 or more, 1 or more, optional' },
  { token: '{2,4}', desc: 'Between 2 and 4 repeats' },
  { token: '*?  +?', desc: 'Lazy (shortest) quantifier' },
  { token: '(abc)', desc: 'Capture group' },
  { token: '(?<name>abc)', desc: 'Named capture group' },
  { token: '(?:abc)', desc: 'Non-capturing group' },
  { token: 'a|b', desc: 'Either a or b' },
  { token: '(?=x)  (?!x)', desc: 'Lookahead: followed by / not followed by' },
  { token: '(?<=x)  (?<!x)', desc: 'Lookbehind: preceded by / not preceded by' },
]

/** Strip the engine's "Invalid regular expression: /x/: " prefix so the message is short. */
export function friendlyRegexError(e: unknown): string {
  const raw = e instanceof Error ? e.message : String(e)
  const stripped = raw.replace(/^Invalid regular expression:\s*(\/.*\/[a-z]*:\s*)?/, '')
  if (!stripped) return 'Invalid regular expression'
  return stripped.charAt(0).toUpperCase() + stripped.slice(1)
}

/** Compile a pattern, returning a friendly error instead of throwing. */
export function buildRegex(pattern: string, flags: string): { regex: RegExp | null; error: string } {
  if (!pattern) return { regex: null, error: '' }
  try {
    return { regex: new RegExp(pattern, flags), error: '' }
  } catch (e) {
    return { regex: null, error: friendlyRegexError(e) }
  }
}

export function findMatches(
  regex: RegExp | null,
  text: string
): { matches: RegexMatch[]; truncated: boolean; error: string } {
  if (!regex || !text) return { matches: [], truncated: false, error: '' }
  const matches: RegexMatch[] = []
  let truncated = false
  const toMatch = (m: RegExpExecArray): RegexMatch => ({
    value: m[0],
    index: m.index,
    end: m.index + m[0].length,
    captures: m.slice(1),
    groups: m.groups ? { ...m.groups } : null,
  })
  try {
    if (regex.flags.includes('g')) {
      const r = new RegExp(regex.source, regex.flags)
      let m: RegExpExecArray | null
      while ((m = r.exec(text)) !== null) {
        if (matches.length >= MAX_MATCHES) {
          truncated = true
          break
        }
        matches.push(toMatch(m))
        if (m[0].length === 0) r.lastIndex++
      }
    } else {
      const m = regex.exec(text)
      if (m) matches.push(toMatch(m))
    }
  } catch (e) {
    return { matches, truncated, error: e instanceof Error ? e.message : 'Matching failed on this input' }
  }
  return { matches, truncated, error: '' }
}

export interface Segment {
  text: string
  /** Index into the matches array when highlighted, otherwise -1. */
  match: number
}

/** Split text into plain and matched segments (empty matches are skipped). */
export function buildSegments(text: string, matches: RegexMatch[]): Segment[] {
  const out: Segment[] = []
  let last = 0
  matches.forEach((m, i) => {
    if (m.end <= m.index || m.index < last) return
    if (m.index > last) out.push({ text: text.slice(last, m.index), match: -1 })
    out.push({ text: m.value, match: i })
    last = m.end
  })
  if (last < text.length) out.push({ text: text.slice(last), match: -1 })
  return out
}

/** 1-based line and column of a character offset. */
export function lineColumn(text: string, index: number): { line: number; column: number } {
  const before = text.slice(0, index)
  const line = before.split('\n').length
  const column = index - (before.lastIndexOf('\n') + 1) + 1
  return { line, column }
}

export function summarize(matches: RegexMatch[], truncated: boolean): string {
  if (matches.length === 0) return 'No matches'
  const n = `${matches.length}${truncated ? '+' : ''}`
  const unique = new Set(matches.map(m => m.value)).size
  return `${n} ${matches.length === 1 && !truncated ? 'match' : 'matches'}, ${unique} unique`
}

/** Replace preview; returns an error string when the replacement cannot be applied. */
export function applyReplace(
  regex: RegExp | null,
  text: string,
  replacement: string
): { output: string; error: string } {
  if (!regex) return { output: '', error: '' }
  try {
    return { output: text.replace(regex, replacement), error: '' }
  } catch (e) {
    return { output: '', error: e instanceof Error ? e.message : 'Replace failed' }
  }
}

/** Matched values, one per line, for the copy button. */
export function matchesToText(matches: RegexMatch[]): string {
  return matches.map(m => m.value).join('\n')
}
