import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  AMBIGUOUS_CHARS,
  CHARSETS,
  DEFAULT_PASSPHRASE_OPTIONS,
  DEFAULT_PASSWORD_OPTIONS,
  classSegments,
  createRandomInt,
  describeStrength,
  formatCrackTime,
  generatePassphrase,
  generatePassword,
  passphraseEntropy,
  passwordEntropy,
  poolSize,
  type RandomInt,
} from '../utils/passwordGenerator'
import { PASSPHRASE_WORDS } from '../utils/passphraseWords'
import PasswordGenerator from '../components/tools/generate-tools/PasswordGenerator'

/** Deterministic xorshift source filling the Uint32Array like crypto.getRandomValues would. */
function seeded(seed = 12345) {
  let s = seed >>> 0
  return (array: Uint32Array) => {
    for (let i = 0; i < array.length; i++) {
      s ^= s << 13
      s >>>= 0
      s ^= s >>> 17
      s ^= s << 5
      s >>>= 0
      array[i] = s
    }
  }
}

const rand = (): RandomInt => createRandomInt(seeded())

describe('createRandomInt', () => {
  it('rejects values from the biased top bucket instead of using modulo', () => {
    // For max 3 the limit is 4294967295, so 4294967295 must be skipped and 7 % 3 = 1 returned.
    const queue = [4294967295, 7]
    const calls: number[] = []
    const r = createRandomInt((a) => {
      a[0] = queue.shift() as number
      calls.push(a[0])
    })
    expect(r(3)).toBe(1)
    expect(calls).toEqual([4294967295, 7])
  })

  it('stays in range and is roughly uniform', () => {
    const r = rand()
    const counts = new Array(7).fill(0)
    for (let i = 0; i < 70000; i++) counts[r(7)]++
    for (const c of counts) expect(Math.abs(c - 10000)).toBeLessThan(500)
  })

  it('rejects invalid bounds', () => {
    const r = rand()
    expect(() => r(0)).toThrow(RangeError)
    expect(() => r(1.5)).toThrow(RangeError)
    expect(r(1)).toBe(0)
  })
})

describe('generatePassword', () => {
  it('honours length and the selected character types', () => {
    const pw = generatePassword({ ...DEFAULT_PASSWORD_OPTIONS, length: 40, symbols: true }, rand())
    expect(pw).toHaveLength(40)
    expect(pw).toMatch(/[A-Z]/)
    expect(pw).toMatch(/[a-z]/)
    expect(pw).toMatch(/[0-9]/)
    expect(pw).toMatch(/[^A-Za-z0-9]/)
  })

  it('guarantees one of each type at the minimum length', () => {
    const r = rand()
    for (let i = 0; i < 200; i++) {
      const pw = generatePassword({ ...DEFAULT_PASSWORD_OPTIONS, length: 4, symbols: true }, r)
      expect(pw).toMatch(/[A-Z]/)
      expect(pw).toMatch(/[a-z]/)
      expect(pw).toMatch(/[0-9]/)
      expect(pw).toMatch(/[^A-Za-z0-9]/)
    }
  })

  it('uses only digits when only numbers are enabled', () => {
    const pw = generatePassword(
      { ...DEFAULT_PASSWORD_OPTIONS, uppercase: false, lowercase: false, symbols: false, length: 30 },
      rand(),
    )
    expect(pw).toMatch(/^[0-9]{30}$/)
  })

  it('excludes ambiguous characters', () => {
    const r = rand()
    for (let i = 0; i < 100; i++) {
      const pw = generatePassword({ ...DEFAULT_PASSWORD_OPTIONS, symbols: true, excludeAmbiguous: true, length: 64 }, r)
      for (const c of AMBIGUOUS_CHARS) expect(pw).not.toContain(c)
    }
  })

  it('returns an empty string when nothing is selected', () => {
    expect(
      generatePassword(
        { ...DEFAULT_PASSWORD_OPTIONS, uppercase: false, lowercase: false, numbers: false, symbols: false },
        rand(),
      ),
    ).toBe('')
  })

  it('is deterministic for a given random source', () => {
    expect(generatePassword(DEFAULT_PASSWORD_OPTIONS, rand())).toBe(generatePassword(DEFAULT_PASSWORD_OPTIONS, rand()))
  })
})

describe('generatePassphrase', () => {
  it('has a large enough, duplicate-free word list', () => {
    expect(PASSPHRASE_WORDS.length).toBeGreaterThanOrEqual(256)
    expect(new Set(PASSPHRASE_WORDS).size).toBe(PASSPHRASE_WORDS.length)
    for (const w of PASSPHRASE_WORDS) expect(w).toMatch(/^[a-z]+$/)
  })

  it('joins the requested number of words with the separator', () => {
    const phrase = generatePassphrase({ ...DEFAULT_PASSPHRASE_OPTIONS, words: 6, separator: '.' }, rand())
    const parts = phrase.split('.')
    expect(parts).toHaveLength(6)
    for (const p of parts) expect(PASSPHRASE_WORDS).toContain(p)
  })

  it('capitalizes and appends a number on request', () => {
    const phrase = generatePassphrase({ words: 3, separator: '-', capitalize: true, addNumber: true }, rand())
    const parts = phrase.split('-')
    expect(parts).toHaveLength(4)
    for (const p of parts.slice(0, 3)) expect(p).toMatch(/^[A-Z][a-z]+$/)
    expect(parts[3]).toMatch(/^\d{1,2}$/)
  })

  it('supports an empty separator', () => {
    expect(generatePassphrase({ ...DEFAULT_PASSPHRASE_OPTIONS, words: 3, separator: '' }, rand())).toMatch(/^[a-z]+$/)
  })
})

describe('entropy and strength', () => {
  it('computes entropy from pool size and length', () => {
    expect(poolSize(DEFAULT_PASSWORD_OPTIONS)).toBe(62)
    expect(passwordEntropy({ ...DEFAULT_PASSWORD_OPTIONS, length: 16 })).toBeCloseTo(16 * Math.log2(62), 5)
    expect(poolSize({ ...DEFAULT_PASSWORD_OPTIONS, excludeAmbiguous: true, symbols: true })).toBe(
      CHARSETS.uppercase.length + CHARSETS.lowercase.length + CHARSETS.numbers.length + CHARSETS.symbols.length - 5,
    )
  })

  it('computes passphrase entropy', () => {
    expect(passphraseEntropy({ ...DEFAULT_PASSPHRASE_OPTIONS, words: 4 }, 256)).toBe(32)
    expect(passphraseEntropy({ ...DEFAULT_PASSPHRASE_OPTIONS, words: 4, addNumber: true }, 256)).toBeCloseTo(
      32 + Math.log2(100),
      5,
    )
  })

  it('labels strength by entropy', () => {
    expect(describeStrength(0).segments).toBe(0)
    expect(describeStrength(20).label).toBe('Very weak')
    expect(describeStrength(30).label).toBe('Weak')
    expect(describeStrength(50).label).toBe('Fair')
    expect(describeStrength(70).label).toBe('Strong')
    expect(describeStrength(95).label).toBe('Very strong')
  })

  it('formats crack times', () => {
    expect(formatCrackTime(0)).toBe('instantly')
    expect(formatCrackTime(20)).toBe('instantly')
    expect(formatCrackTime(50)).toMatch(/hour|day/)
    expect(formatCrackTime(60)).toMatch(/year/)
    expect(formatCrackTime(200)).toBe('over a trillion years')
    expect(formatCrackTime(64, 1)).toMatch(/billion years/)
  })
})

describe('classSegments', () => {
  it('groups consecutive characters by class', () => {
    expect(classSegments('ab12#!c')).toEqual([
      { cls: 'letter', text: 'ab' },
      { cls: 'digit', text: '12' },
      { cls: 'symbol', text: '#!' },
      { cls: 'letter', text: 'c' },
    ])
    expect(classSegments('')).toEqual([])
  })
})

describe('PasswordGenerator markup', () => {
  it('renders a placeholder, not a password, on the server', () => {
    const html = renderToStaticMarkup(createElement(PasswordGenerator))
    expect(html).toContain('Generating')
    expect(html).toContain('aria-live="polite"')
    expect(html).toContain('aria-label="Length"')
    expect(html).toContain('role="switch"')
    expect(html).toContain('role="meter"')
    expect(html).not.toContain('class="text-bright">')
  })
})
