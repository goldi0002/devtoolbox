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

/** How long matching may run before the worker is terminated. */
export const MATCH_TIMEOUT_MS = 2000

export const TIMEOUT_MESSAGE =
  'Pattern took too long (over 2 seconds), possible catastrophic backtracking. Matching was stopped. Try a simpler pattern or a shorter test string.'

export const NESTED_QUANTIFIER_WARNING =
  'This pattern repeats a group that already contains a repeat, like (a+)+. On input that does not match it can backtrack catastrophically and run very slowly.'

interface Quantifier {
  unbounded: boolean
  /** True when the atom can repeat more than once. */
  repeats: boolean
  next: number
}

function quantifierAt(pattern: string, i: number): Quantifier | null {
  const c = pattern[i]
  let next = i + 1
  let unbounded = false
  let repeats = false
  if (c === '*' || c === '+') {
    unbounded = true
    repeats = true
  } else if (c === '?') {
    return { unbounded: false, repeats: false, next }
  } else if (c === '{') {
    const m = /^\{(\d+)(,(\d*))?\}/.exec(pattern.slice(i))
    if (!m) return null
    next = i + m[0].length
    unbounded = m[2] !== undefined && m[3] === ''
    repeats = unbounded || (m[2] !== undefined ? Number(m[3]) > 1 : Number(m[1]) > 1)
  } else {
    return null
  }
  if (pattern[next] === '?') next++
  return { unbounded, repeats, next }
}

/**
 * Cheap static check for nested quantifiers such as (a+)+, (a*)*, (a|b+){2,}.
 * It flags a group that contains an unbounded repeat and is itself repeated more
 * than once. It is a heuristic, not a proof of catastrophic backtracking.
 */
export function hasNestedQuantifier(pattern: string): boolean {
  // Each stack frame records whether the enclosing group already holds an unbounded repeat.
  const stack: boolean[] = []
  let current = false
  let i = 0
  // Skip over a character-class body so its contents are not read as syntax.
  const skipClass = (start: number): number => {
    let j = start + 1
    if (pattern[j] === '^') j++
    if (pattern[j] === ']') j++
    while (j < pattern.length && pattern[j] !== ']') j += pattern[j] === '\\' ? 2 : 1
    return j + 1
  }
  while (i < pattern.length) {
    const c = pattern[i]
    if (c === '(') {
      stack.push(current)
      current = false
      i++
      continue
    }
    if (c === ')') {
      const inner: boolean = current
      current = stack.length ? (stack.pop() as boolean) : false
      const q = quantifierAt(pattern, i + 1)
      if (q) {
        if (inner && q.repeats) return true
        current = current || inner || q.unbounded
        i = q.next
      } else {
        current = current || inner
        i++
      }
      continue
    }
    let atomEnd: number
    if (c === '\\') atomEnd = i + 2
    else if (c === '[') atomEnd = skipClass(i)
    else atomEnd = i + 1
    const q = quantifierAt(pattern, atomEnd)
    if (q) {
      if (q.unbounded) current = true
      i = q.next
    } else {
      i = atomEnd
    }
  }
  return false
}

export interface RegexJob {
  pattern: string
  flags: string
  text: string
  /** Replacement string, or null when no replace preview is wanted. */
  replacement: string | null
}

export interface RegexJobResult {
  matches: RegexMatch[]
  truncated: boolean
  error: string
  replaced: { output: string; error: string }
  ms: number
}

/** Everything the tool computes from user input; runs inside the worker (or inline as a fallback). */
export function runRegexJob(job: RegexJob): RegexJobResult {
  const t0 = typeof performance !== 'undefined' ? performance.now() : 0
  const { regex } = buildRegex(job.pattern, job.flags)
  const found = findMatches(regex, job.text)
  const replaced =
    job.replacement === null ? { output: '', error: '' } : applyReplace(regex, job.text, job.replacement)
  const ms = typeof performance !== 'undefined' ? performance.now() - t0 : 0
  return { ...found, replaced, ms }
}
