import { describe, it, expect } from 'vitest'
import { dedupeKeywords } from '../utils/dedupeKeywords'

describe('dedupeKeywords', () => {
  it('removes case-insensitive duplicates and preserves order', () => {
    expect(dedupeKeywords(['JSON', 'format', 'json'], ['Format', 'beautify', 'JSON'])).toEqual(['JSON', 'format', 'beautify'])
  })
  it('handles undefined lists and blanks', () => {
    expect(dedupeKeywords(['a', ' '], undefined)).toEqual(['a'])
    expect(dedupeKeywords()).toEqual([])
  })
})
