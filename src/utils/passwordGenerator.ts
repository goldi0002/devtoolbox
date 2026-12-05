import { getStrengthLevel, type StrengthLevel } from './passwordStrength'
import { PASSPHRASE_WORDS } from './passphraseWords'

/** Fills the array with random 32-bit values (crypto.getRandomValues in the browser). */
export type FillRandom = (array: Uint32Array) => unknown
/** Returns an unbiased integer in [0, maxExclusive). */
export type RandomInt = (maxExclusive: number) => number

const defaultFill: FillRandom = (array) => crypto.getRandomValues(array)

/**
 * Unbiased random integer using rejection sampling: values from the incomplete top
 * "bucket" of the 32-bit range are discarded instead of wrapped with a modulo.
 */
export function createRandomInt(fill: FillRandom = defaultFill): RandomInt {
  const buffer = new Uint32Array(1)
  return (maxExclusive: number) => {
    if (!Number.isInteger(maxExclusive) || maxExclusive < 1 || maxExclusive > 2 ** 32) {
      throw new RangeError('maxExclusive must be an integer between 1 and 2^32')
    }
    const limit = Math.floor(2 ** 32 / maxExclusive) * maxExclusive
    for (;;) {
      fill(buffer)
      if (buffer[0] < limit) return buffer[0] % maxExclusive
    }
  }
}

export const CHARSETS = {
  uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  lowercase: 'abcdefghijklmnopqrstuvwxyz',
  numbers: '0123456789',
  symbols: '!@#$%^&*()_+-=[]{}|;:,.<>?',
} as const

export const AMBIGUOUS_CHARS = 'Il1O0'

export const MIN_LENGTH = 4
export const MAX_LENGTH = 64
export const MIN_WORDS = 3
export const MAX_WORDS = 10
export const MIN_BATCH = 1
export const MAX_BATCH = 100

export interface PasswordOptions {
  length: number
  uppercase: boolean
  lowercase: boolean
  numbers: boolean
  symbols: boolean
  excludeAmbiguous: boolean
  /** Guarantee at least one character from every enabled type. */
  requireEach: boolean
}

export const DEFAULT_PASSWORD_OPTIONS: PasswordOptions = {
  length: 16,
  uppercase: true,
  lowercase: true,
  numbers: true,
  symbols: false,
  excludeAmbiguous: false,
  requireEach: true,
}

export const SEPARATORS = [
  { id: 'hyphen', label: 'Hyphen (-)', value: '-' },
  { id: 'space', label: 'Space', value: ' ' },
  { id: 'dot', label: 'Dot (.)', value: '.' },
  { id: 'underscore', label: 'Underscore (_)', value: '_' },
  { id: 'none', label: 'None', value: '' },
] as const

export interface PassphraseOptions {
  words: number
  separator: string
  capitalize: boolean
  addNumber: boolean
}

export const DEFAULT_PASSPHRASE_OPTIONS: PassphraseOptions = {
  words: 5,
  separator: '-',
  capitalize: false,
  addNumber: false,
}

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  return Math.min(max, Math.max(min, Math.round(value)))
}

/** The enabled character sets after the ambiguous-character filter, dropping any that end up empty. */
export function activeCharsets(options: PasswordOptions): string[] {
  const enabled: string[] = []
  if (options.uppercase) enabled.push(CHARSETS.uppercase)
  if (options.lowercase) enabled.push(CHARSETS.lowercase)
  if (options.numbers) enabled.push(CHARSETS.numbers)
  if (options.symbols) enabled.push(CHARSETS.symbols)
  return enabled
    .map((set) => (options.excludeAmbiguous ? [...set].filter((c) => !AMBIGUOUS_CHARS.includes(c)).join('') : set))
    .filter(Boolean)
}

export function poolSize(options: PasswordOptions): number {
  return activeCharsets(options).reduce((total, set) => total + set.length, 0)
}

function shuffle<T>(items: T[], randomInt: RandomInt): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[items[i], items[j]] = [items[j], items[i]]
  }
  return items
}

export function generatePassword(options: PasswordOptions, randomInt: RandomInt): string {
  const sets = activeCharsets(options)
  if (sets.length === 0) return ''
  const pool = sets.join('')
  const length = clamp(options.length, 1, 1024)
  const chars: string[] = []
  if (options.requireEach) {
    for (const set of sets.slice(0, length)) chars.push(set[randomInt(set.length)])
  }
  while (chars.length < length) chars.push(pool[randomInt(pool.length)])
  // The guaranteed characters were appended first, so shuffle to spread them out evenly.
  return (options.requireEach ? shuffle(chars, randomInt) : chars).join('')
}

export function generatePassphrase(
  options: PassphraseOptions,
  randomInt: RandomInt,
  wordList: readonly string[] = PASSPHRASE_WORDS,
): string {
  const count = clamp(options.words, 1, 100)
  const words: string[] = []
  for (let i = 0; i < count; i++) {
    const word = wordList[randomInt(wordList.length)]
    words.push(options.capitalize ? word.charAt(0).toUpperCase() + word.slice(1) : word)
  }
  if (options.addNumber) words.push(String(randomInt(100)))
  return words.join(options.separator)
}

/** Entropy in bits of a password drawn uniformly from the pool (slightly optimistic with requireEach). */
export function passwordEntropy(options: PasswordOptions): number {
  const size = poolSize(options)
  return size > 1 ? clamp(options.length, 1, 1024) * Math.log2(size) : 0
}

export function passphraseEntropy(options: PassphraseOptions, wordCount = PASSPHRASE_WORDS.length): number {
  return clamp(options.words, 1, 100) * Math.log2(wordCount) + (options.addNumber ? Math.log2(100) : 0)
}

/** Assumed attacker speed for the crack-time estimate: an offline attack on a fast hash with GPUs. */
export const ASSUMED_GUESSES_PER_SECOND = 1e10
export const CRACK_TIME_ASSUMPTION =
  'Estimate assumes an offline attacker making 10 billion guesses per second and finding the password after trying half of all possibilities.'

export function formatCrackTime(entropyBits: number, guessesPerSecond = ASSUMED_GUESSES_PER_SECOND): string {
  if (!(entropyBits > 0)) return 'instantly'
  const seconds = Math.pow(2, entropyBits - 1) / guessesPerSecond
  const minute = 60
  const hour = 3600
  const day = 86400
  const year = day * 365
  const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`
  if (seconds < 1) return 'instantly'
  if (seconds < minute) return plural(Math.round(seconds), 'second')
  if (seconds < hour) return plural(Math.round(seconds / minute), 'minute')
  if (seconds < day) return plural(Math.round(seconds / hour), 'hour')
  if (seconds < year) return plural(Math.round(seconds / day), 'day')
  if (seconds < year * 1000) return plural(Math.round(seconds / year), 'year')
  if (seconds < year * 1e6) return `${Math.round(seconds / year / 1000).toLocaleString('en-US')} thousand years`
  if (seconds < year * 1e9) return `${Math.round(seconds / year / 1e6).toLocaleString('en-US')} million years`
  if (seconds < year * 1e12) return `${Math.round(seconds / year / 1e9).toLocaleString('en-US')} billion years`
  return 'over a trillion years'
}

const LEVEL_LABELS: Record<StrengthLevel, string> = {
  'very-weak': 'Very weak',
  weak: 'Weak',
  fair: 'Fair',
  strong: 'Strong',
  'very-strong': 'Very strong',
}

export interface GeneratedStrength {
  level: StrengthLevel
  label: string
  /** 0-5 filled meter segments. */
  segments: number
  bits: number
  crackTime: string
}

const LEVEL_SEGMENTS: Record<StrengthLevel, number> = {
  'very-weak': 1,
  weak: 2,
  fair: 3,
  strong: 4,
  'very-strong': 5,
}

export function describeStrength(entropyBits: number): GeneratedStrength {
  if (!(entropyBits > 0)) {
    return { level: 'very-weak', label: 'None', segments: 0, bits: 0, crackTime: 'instantly' }
  }
  const level = getStrengthLevel(entropyBits)
  return {
    level,
    label: LEVEL_LABELS[level],
    segments: LEVEL_SEGMENTS[level],
    bits: entropyBits,
    crackTime: formatCrackTime(entropyBits),
  }
}

export type CharClass = 'letter' | 'digit' | 'symbol'

export function charClass(char: string): CharClass {
  if (/[0-9]/.test(char)) return 'digit'
  if (/\p{L}/u.test(char)) return 'letter'
  return 'symbol'
}

/** Groups consecutive characters of the same class so the display renders few nodes. */
export function classSegments(text: string): { cls: CharClass; text: string }[] {
  const out: { cls: CharClass; text: string }[] = []
  for (const char of text) {
    const cls = charClass(char)
    const last = out[out.length - 1]
    if (last && last.cls === cls) last.text += char
    else out.push({ cls, text: char })
  }
  return out
}
