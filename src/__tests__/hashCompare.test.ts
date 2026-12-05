import { describe, expect, it } from 'vitest'
import {
  DEFAULT_OPTIONS,
  compareHashes,
  detectAlgorithm,
  detectionText,
  diffStrings,
  equivalentEncodings,
  normalizeHashValue,
} from '../utils/hashCompare'

const H256 = '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824'
const H256_B64 = 'LPJNul+wow4m6DsqxbninhsWHlwfp0JecwQzYpOLmCQ='
const off = { ignoreCase: false, ignoreWhitespace: false, stripPrefixes: false }

describe('normalizeHashValue', () => {
  it('strips prefixes, filename, 0x and colons, folds case', () => {
    expect(normalizeHashValue(`SHA256:${H256.toUpperCase()}  file.bin`, DEFAULT_OPTIONS)).toBe(H256)
    expect(normalizeHashValue('0xABCD', DEFAULT_OPTIONS)).toBe('abcd')
    expect(normalizeHashValue('AB:CD:EF', DEFAULT_OPTIONS)).toBe('abcdef')
    expect(normalizeHashValue('md5: ABCD 1234', DEFAULT_OPTIONS)).toBe('abcd1234')
  })
  it('respects disabled options', () => {
    expect(normalizeHashValue(' ABCD 12 ', off)).toBe('ABCD 12')
    expect(normalizeHashValue('ABCD 12', { ...off, ignoreWhitespace: true })).toBe('ABCD12')
    expect(normalizeHashValue('ABCD', { ...off, ignoreCase: true })).toBe('abcd')
  })
  it('never lowercases Base64', () => {
    expect(normalizeHashValue(H256_B64, DEFAULT_OPTIONS)).toBe(H256_B64)
  })
})

describe('detectAlgorithm', () => {
  it('guesses from hex length', () => {
    expect(detectAlgorithm('a'.repeat(32))?.label).toBe('MD5')
    expect(detectAlgorithm('a'.repeat(40))?.label).toBe('SHA-1')
    expect(detectAlgorithm(H256)?.label).toBe('SHA-256')
    expect(detectAlgorithm('a'.repeat(96))?.label).toBe('SHA-384')
    expect(detectAlgorithm('a'.repeat(128))?.label).toBe('SHA-512')
  })
  it('guesses Base64 variants', () => {
    expect(detectAlgorithm(H256_B64)).toEqual({ label: 'SHA-256', encoding: 'base64' })
    expect(detectAlgorithm(H256_B64.replace(/=$/, ''))?.label).toBe('SHA-256')
    expect(detectAlgorithm('XUFAKrxLKna5cZ2REBfFkg==')?.label).toBe('MD5')
  })
  it('returns null for unknown shapes', () => {
    expect(detectAlgorithm('')).toBeNull()
    expect(detectAlgorithm('abc')).toBeNull()
    expect(detectAlgorithm('not a hash!')).toBeNull()
    expect(detectionText(null, 3)).toBe('Unknown format')
    expect(detectionText(detectAlgorithm(H256), 64)).toBe('Looks like SHA-256 (hex)')
  })
})

describe('equivalentEncodings', () => {
  it('matches hex with its Base64 form, padded or not, and url-safe', () => {
    expect(equivalentEncodings(H256, H256_B64)).toBe(true)
    expect(equivalentEncodings(H256_B64.replace('=', ''), H256)).toBe(true)
    expect(equivalentEncodings(H256, H256_B64.replace('+', '-'))).toBe(true)
    expect(equivalentEncodings(H256, 'AAAA')).toBe(false)
  })
})

describe('diffStrings', () => {
  it('reports identical strings', () => {
    expect(diffStrings('abc', 'abc')).toMatchObject({ firstIndex: -1, count: 0 })
  })
  it('finds first position and count', () => {
    const d = diffStrings('abcdef', 'abXdeY')
    expect(d.firstIndex).toBe(2)
    expect(d.count).toBe(2)
    expect(d.runsA.map(r => r.text)).toEqual(['ab', 'c', 'de', 'f'])
    expect(d.runsA.map(r => r.diff)).toEqual([false, true, false, true])
  })
  it('counts the tail of the longer string', () => {
    const d = diffStrings('abcd', 'ab')
    expect(d.count).toBe(2)
    expect(d.firstIndex).toBe(2)
    expect(d.runsB).toEqual([{ text: 'ab', diff: false }])
  })
})

describe('compareHashes', () => {
  it('waits for input', () => {
    expect(compareHashes('', '', DEFAULT_OPTIONS)).toMatchObject({ status: 'waiting', reason: 'Enter Hash A and Hash B to compare.' })
    expect(compareHashes('abc', '  ', DEFAULT_OPTIONS)).toMatchObject({ status: 'waiting', reason: 'Enter Hash B to compare.' })
  })
  it('matches after normalisation', () => {
    expect(compareHashes(`sha256:${H256.toUpperCase()}`, `${H256}  x.iso`, DEFAULT_OPTIONS)).toMatchObject({ status: 'match', kind: 'exact' })
  })
  it('does not match case differences when ignore case is off', () => {
    const r = compareHashes('ABCD', 'abcd', { ...DEFAULT_OPTIONS, ignoreCase: false })
    expect(r.status).toBe('mismatch')
  })
  it('matches hex against Base64', () => {
    expect(compareHashes(H256, H256_B64, DEFAULT_OPTIONS)).toMatchObject({ status: 'match', kind: 'encoding' })
  })
  it('explains mismatches with position and count', () => {
    const r = compareHashes(H256, H256.slice(0, -1) + '5', DEFAULT_OPTIONS)
    expect(r.status).toBe('mismatch')
    if (r.status === 'mismatch') {
      expect(r.diff.firstIndex).toBe(63)
      expect(r.diff.count).toBe(1)
      expect(r.reason).toContain('1 position')
      expect(r.reason).toContain('character 64')
      expect(r.hint).toBe('')
    }
  })
  it('hints at different algorithms or truncation when lengths differ', () => {
    const r = compareHashes('a'.repeat(32), 'a'.repeat(40), DEFAULT_OPTIONS)
    if (r.status !== 'mismatch') throw new Error('expected mismatch')
    expect(r.hint).toContain('MD5 against SHA-1')
    const t = compareHashes(H256, H256.slice(0, 60), DEFAULT_OPTIONS)
    if (t.status !== 'mismatch') throw new Error('expected mismatch')
    expect(t.hint).toContain('truncated')
  })
})
