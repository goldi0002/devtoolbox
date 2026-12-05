export type CaseMode =
  | 'upper'
  | 'lower'
  | 'title'
  | 'sentence'
  | 'camel'
  | 'pascal'
  | 'snake'
  | 'constant'
  | 'kebab'
  | 'dot'
  | 'path'

export type CaseGroup = 'text' | 'code'

export interface CaseModeInfo {
  value: CaseMode
  label: string
  group: CaseGroup
}

export const CASE_GROUPS: ReadonlyArray<{ id: CaseGroup; label: string }> = [
  { id: 'text', label: 'Sentence & words' },
  { id: 'code', label: 'Code identifiers' },
]

export const CASE_MODES: ReadonlyArray<CaseModeInfo> = [
  { value: 'upper', label: 'UPPERCASE', group: 'text' },
  { value: 'lower', label: 'lowercase', group: 'text' },
  { value: 'title', label: 'Title Case', group: 'text' },
  { value: 'sentence', label: 'Sentence case', group: 'text' },
  { value: 'camel', label: 'camelCase', group: 'code' },
  { value: 'pascal', label: 'PascalCase', group: 'code' },
  { value: 'snake', label: 'snake_case', group: 'code' },
  { value: 'constant', label: 'CONSTANT_CASE', group: 'code' },
  { value: 'kebab', label: 'kebab-case', group: 'code' },
  { value: 'dot', label: 'dot.case', group: 'code' },
  { value: 'path', label: 'path/case', group: 'code' },
]

export function capitalizeWord(word: string): string {
  if (!word) return ''
  const [first = '', ...rest] = Array.from(word)
  return first.toUpperCase() + rest.join('').toLowerCase()
}

/**
 * Splits one line into words. Handles spaces and punctuation, snake_case, kebab-case, camelCase,
 * PascalCase and acronyms: `parseHTTPResponse2xx` becomes parse, HTTP, Response, 2xx.
 * A digit run stays glued to the letters before it (`utf8`, `HTTP2`) unless letters follow it
 * (`Response2xx`), and a capital after a digit starts a new word (`sha256Hash`).
 */
export function splitWords(input: string): string[] {
  return input
    .replace(/['’]/g, '')
    .replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, '$1 $2')
    .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, '$1 $2')
    .replace(/(\p{Ll})(?=\p{N}+\p{L})/gu, '$1 ')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
}

function sentenceLine(line: string): string {
  const normalized = line.trim().toLowerCase()
  if (!normalized) return ''
  return normalized.replace(/(^\p{L})|([.!?]\s+\p{L})/gu, (m) => m.toUpperCase())
}

function titleLine(line: string): string {
  // Plain text keeps its spacing and punctuation; identifiers are split into words first.
  const spaced = line.replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, '$1 $2').replace(/_+/g, ' ')
  return spaced.replace(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu, capitalizeWord)
}

function convertLine(line: string, mode: CaseMode): string {
  switch (mode) {
    case 'upper':
      return line.toUpperCase()
    case 'lower':
      return line.toLowerCase()
    case 'title':
      return titleLine(line)
    case 'sentence':
      return sentenceLine(line)
  }
  const words = splitWords(line)
  switch (mode) {
    case 'camel':
      return words.map((w, i) => (i === 0 ? w.toLowerCase() : capitalizeWord(w))).join('')
    case 'pascal':
      return words.map(capitalizeWord).join('')
    case 'snake':
      return words.map((w) => w.toLowerCase()).join('_')
    case 'constant':
      return words.map((w) => w.toUpperCase()).join('_')
    case 'kebab':
      return words.map((w) => w.toLowerCase()).join('-')
    case 'dot':
      return words.map((w) => w.toLowerCase()).join('.')
    case 'path':
      return words.map((w) => w.toLowerCase()).join('/')
  }
}

/** Converts every line on its own; blank lines and line breaks are kept. */
export function convertCase(input: string, mode: CaseMode): string {
  return input
    .split(/\r?\n/)
    .map((line) => convertLine(line, mode))
    .join('\n')
}

export function convertAll(input: string): Record<CaseMode, string> {
  const result = {} as Record<CaseMode, string>
  for (const m of CASE_MODES) result[m.value] = convertCase(input, m.value)
  return result
}

export const CASE_EXAMPLES: ReadonlyArray<{ label: string; text: string }> = [
  { label: 'Sentence', text: 'the quick brown fox jumps over the lazy dog. it was fast!' },
  { label: 'Variable', text: 'parseHTTPResponse2xx' },
  { label: 'Snake field', text: 'user_profile_image_url' },
  { label: 'Title', text: 'Getting Started With The Case Converter' },
  { label: 'Multi-line', text: 'first_name\nlast_name\nemailAddress\nPhone-Number' },
]
